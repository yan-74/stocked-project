import express from 'express';
import Stripe from 'stripe';
import process from 'node:process';
import { ensureAuth } from '../middleware/ensure-auth.mjs';
import supabase from '../config/supabase.mjs';

const router = express.Router();

let stripeClientFactoryOverride = null;


function getStripeClient() {
  const secretKey = process.env.STRIPE_SECRET_KEY;

  if (!secretKey) {
    throw new Error('STRIPE_SECRET_KEY is not configured');
  }

  return new Stripe(secretKey);
}

function resolveStripeClient() {
  if (typeof stripeClientFactoryOverride === 'function') {
    return stripeClientFactoryOverride();
  }
  return getStripeClient();
}

export function __setStripeClientFactoryForTests(factory) {
  stripeClientFactoryOverride = factory;
}

export function __resetStripeClientFactoryForTests() {
  stripeClientFactoryOverride = null;
}

function normalizeMode(mode) {
  const normalized = String(mode || '').trim().toLowerCase();
  if (normalized === 'payment') return 'payment';
  return 'subscription';
}

async function getProfileStripeCustomerId(userId) {
  const { data, error } = await supabase
    .from('profiles')
    .select('stripe_customer_id')
    .eq('id', userId)
    .maybeSingle();

  if (error) {
    throw new Error(`Failed to load Stripe customer mapping: ${error.message}`);
  }

  return data?.stripe_customer_id || null;
}

async function saveProfileStripeCustomerId(userId, stripeCustomerId) {
  const { error } = await supabase
    .from('profiles')
    .update({ stripe_customer_id: stripeCustomerId })
    .eq('id', userId);

  if (error) {
    throw new Error(`Failed to save Stripe customer mapping: ${error.message}`);
  }
}

async function getOrCreateStripeCustomer({ stripe, userId, email }) {
  const existingCustomerId = await getProfileStripeCustomerId(userId);
  if (existingCustomerId) {
    return { id: existingCustomerId };
  }

  // Keep customer metadata tied to the Supabase auth user id.
  const customer = await stripe.customers.create({
    email,
    metadata: {
      supabase_user_id: userId,
    },
  });

  await saveProfileStripeCustomerId(userId, customer.id);

  return customer;
}

async function createSubscriptionCheckout({ stripe, customerId, userId = null }) {
  const monthlyPriceId = process.env.STRIPE_PRICE_ID_MONTHLY;
  if (!monthlyPriceId) {
    throw new Error('STRIPE_PRICE_ID_MONTHLY is not configured');
  }

  const metadata = userId ? { supabase_user_id: userId } : { partner_signup: 'true' };
  const subscription = await stripe.subscriptions.create({
    customer: customerId,
    items: [{ price: monthlyPriceId }],
    payment_behavior: 'default_incomplete',
    payment_settings: {
      save_default_payment_method: 'on_subscription',
    },
    expand: [
      'latest_invoice.payment_intent',
      'latest_invoice.confirmation_secret',
      'pending_setup_intent',
    ],
    metadata,
  });

  const paymentIntent = subscription.latest_invoice?.payment_intent;
  const confirmationSecret = subscription.latest_invoice?.confirmation_secret?.client_secret;
  const setupIntent = subscription.pending_setup_intent;

  const paymentClientSecret = confirmationSecret || paymentIntent?.client_secret || null;
  const setupClientSecret = setupIntent?.client_secret || null;
  const clientSecret = paymentClientSecret || setupClientSecret;
  const intentType = paymentClientSecret ? 'payment' : (setupClientSecret ? 'setup' : null);

  if (!clientSecret && ['active', 'trialing'].includes(subscription.status)) {
    return {
      checkoutRequired: false,
      customerId,
      subscriptionId: subscription.id,
      status: subscription.status,
      message: 'Subscription created without immediate payment confirmation.',
    };
  }

  if (!clientSecret) {
    throw new Error(`Stripe did not return a client secret for subscription status: ${subscription.status}`);
  }

  return {
    checkoutRequired: true,
    clientSecret,
    intentType,
    customerId,
    subscriptionId: subscription.id,
    paymentIntentId: paymentIntent?.id || null,
    setupIntentId: setupIntent?.id || null,
    status: subscription.status,
  };
}

// Public endpoint used before account creation to initialize partner signup billing.
router.post('/create-partner-signup-intent', async (req, res) => {
  try {
    const stripe = resolveStripeClient();
    const email = typeof req.body?.email === 'string' ? req.body.email.trim() : '';

    const customer = await stripe.customers.create({
      email: email || undefined,
      metadata: {
        partner_signup: 'true',
      },
    });

    const checkout = await createSubscriptionCheckout({
      stripe,
      customerId: customer.id,
    });

    return res.status(200).json(checkout);
  } catch (error) {
    return res.status(500).json({ error: error.message || 'Failed to create partner signup intent' });
  }
});

// Public endpoint to verify checkout success before partner account registration.
router.post('/verify-partner-signup-payment', async (req, res) => {
  try {
    const stripe = resolveStripeClient();
    const paymentIntentId = typeof req.body?.paymentIntentId === 'string' ? req.body.paymentIntentId.trim() : '';
    const setupIntentId = typeof req.body?.setupIntentId === 'string' ? req.body.setupIntentId.trim() : '';
    const subscriptionId = typeof req.body?.subscriptionId === 'string' ? req.body.subscriptionId.trim() : '';

    if (!paymentIntentId && !setupIntentId && !subscriptionId) {
      return res.status(400).json({ error: 'A paymentIntentId, setupIntentId, or subscriptionId is required.' });
    }

    if (paymentIntentId) {
      const paymentIntent = await stripe.paymentIntents.retrieve(paymentIntentId);
      const verified = paymentIntent?.status === 'succeeded';
      return res.status(200).json({
        verified,
        type: 'payment_intent',
        id: paymentIntentId,
        status: paymentIntent?.status || null,
        message: verified ? 'Partner signup payment verified.' : 'Payment intent is not succeeded.',
      });
    }

    if (setupIntentId) {
      const setupIntent = await stripe.setupIntents.retrieve(setupIntentId);
      const verified = setupIntent?.status === 'succeeded';
      return res.status(200).json({
        verified,
        type: 'setup_intent',
        id: setupIntentId,
        status: setupIntent?.status || null,
        message: verified ? 'Partner signup payment method verified.' : 'Setup intent is not succeeded.',
      });
    }

    const subscription = await stripe.subscriptions.retrieve(subscriptionId);
    const verified = ['active', 'trialing'].includes(subscription?.status || '');
    return res.status(200).json({
      verified,
      type: 'subscription',
      id: subscriptionId,
      status: subscription?.status || null,
      message: verified ? 'Partner signup subscription verified.' : 'Subscription is not active yet.',
    });
  } catch (error) {
    return res.status(500).json({ error: error.message || 'Failed to verify partner signup payment' });
  }
});

router.post('/create-intent', ensureAuth, async (req, res) => {
  try {
    const mode = normalizeMode(req.body?.mode);
    const currency = String(req.body?.currency || 'usd').trim().toLowerCase();
    const amountCents = Number(req.body?.amountCents);
    const userId = req.user?.id;
    const email = req.user?.email || null;

    if (!userId) {
      return res.status(401).json({ error: 'Unauthorized user context' });
    }

    if (mode === 'payment') {
      if (!Number.isFinite(amountCents) || !Number.isInteger(amountCents) || amountCents <= 0) {
        return res.status(400).json({ error: 'amountCents must be a positive integer for payment mode' });
      }
    }

    const stripe = resolveStripeClient();

    const customer = await getOrCreateStripeCustomer({
      stripe,
      userId,
      email,
    });

    if (mode === 'payment') {
      const paymentIntent = await stripe.paymentIntents.create({
        amount: amountCents,
        currency,
        customer: customer.id,
        automatic_payment_methods: {
          enabled: true,
        },
        metadata: {
          supabase_user_id: userId,
        },
      });

      return res.status(200).json({
        mode,
        clientSecret: paymentIntent.client_secret,
        paymentIntentId: paymentIntent.id,
        customerId: customer.id,
      });
    }

    const checkout = await createSubscriptionCheckout({
      stripe,
      customerId: customer.id,
      userId,
    });

    return res.status(200).json({
      mode,
      ...checkout,
    });
  } catch (error) {
    return res.status(500).json({ error: error.message || 'Failed to create Stripe intent' });
  }
});

export default router;
