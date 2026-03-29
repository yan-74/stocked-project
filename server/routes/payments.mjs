import express from 'express';
import Stripe from 'stripe';
import process from 'node:process';
import { ensureAuth } from '../middleware/ensure-auth.mjs';
import supabase from '../config/supabase.mjs';

const router = express.Router();

let stripeClientFactoryOverride = null;

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}


function normalizeSubscriptionStatus(status) {
  const normalized = String(status || '').trim().toLowerCase();
  const allowed = new Set([
    'incomplete',
    'incomplete_expired',
    'trialing',
    'active',
    'past_due',
    'canceled',
    'unpaid',
    'paused',
  ]);

  if (allowed.has(normalized)) {
    return normalized;
  }

  return 'incomplete';
}

function normalizePaymentStatus(status) {
  const normalized = String(status || '').trim().toLowerCase();

  if (normalized === 'succeeded') return 'succeeded';
  if (normalized === 'failed') return 'failed';
  if (normalized === 'processing') return 'processing';
  if (normalized === 'requires_action') return 'requires_action';
  if (normalized === 'canceled') return 'canceled';
  if (normalized === 'refunded') return 'refunded';

  // Map Stripe intermediate/unknown states into the supported schema enum.
  return 'pending';
}

function toIsoTimestamp(unixSeconds) {
  if (!Number.isFinite(unixSeconds)) {
    return null;
  }

  return new Date(Number(unixSeconds) * 1000).toISOString();
}

function safeInteger(value, fallback = 0) {
  const numeric = Number(value);
  if (!Number.isFinite(numeric)) {
    return fallback;
  }

  return Math.max(0, Math.round(numeric));
}

function normalizeCurrency(value) {
  const normalized = String(value || 'usd').trim().toLowerCase();
  if (normalized.length === 3) {
    return normalized;
  }

  return 'usd';
}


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
  for (let attempt = 1; attempt <= 3; attempt += 1) {
    const { data, error } = await supabase
      .from('profiles')
      .update({ stripe_customer_id: stripeCustomerId })
      .eq('id', userId)
      .select('id')
      .maybeSingle();

    if (error) {
      throw new Error(`Failed to save Stripe customer mapping: ${error.message}`);
    }

    if (data?.id) {
      return;
    }

    // Newly created auth users can race profile-trigger materialization.
    await sleep(150 * attempt);
  }

  throw new Error('Failed to save Stripe customer mapping: profile not found for this user');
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

async function upsertSubscriptionRecord({ userId, stripeCustomerId, subscription }) {
  if (!userId || !subscription?.id) {
    return null;
  }

  const subscriptionItem = Array.isArray(subscription.items?.data) ? subscription.items.data[0] : null;
  const stripePriceId = subscriptionItem?.price?.id || null;

  const payload = {
    user_id: userId,
    stripe_customer_id: stripeCustomerId || String(subscription.customer || ''),
    stripe_subscription_id: subscription.id,
    stripe_price_id: stripePriceId,
    status: normalizeSubscriptionStatus(subscription.status),
    cancel_at_period_end: Boolean(subscription.cancel_at_period_end),
    current_period_start: toIsoTimestamp(subscription.current_period_start),
    current_period_end: toIsoTimestamp(subscription.current_period_end),
    canceled_at: toIsoTimestamp(subscription.canceled_at),
    trial_start: toIsoTimestamp(subscription.trial_start),
    trial_end: toIsoTimestamp(subscription.trial_end),
    updated_at: new Date().toISOString(),
  };

  const { data, error } = await supabase
    .from('subscriptions')
    .upsert(payload, {
      onConflict: 'stripe_subscription_id',
    })
    .select('id')
    .maybeSingle();

  if (error) {
    throw new Error(`Failed to upsert subscription record: ${error.message}`);
  }

  return data?.id || null;
}

async function upsertPaymentRecord({
  userId,
  subscriptionRecordId,
  stripeCustomerId,
  stripeSubscriptionId,
  paymentIntent,
  setupIntentId,
}) {
  if (!userId) {
    return null;
  }

  const amountCents = safeInteger(paymentIntent?.amount_received ?? paymentIntent?.amount ?? 0);
  const currency = normalizeCurrency(paymentIntent?.currency || 'usd');
  const rawPaidAt = paymentIntent?.created;
  const status = paymentIntent
    ? normalizePaymentStatus(paymentIntent.status)
    : normalizePaymentStatus(setupIntentId ? 'processing' : 'pending');

  const payload = {
    user_id: userId,
    subscription_id: subscriptionRecordId,
    stripe_customer_id: stripeCustomerId || null,
    stripe_subscription_id: stripeSubscriptionId || null,
    stripe_invoice_id: paymentIntent?.invoice || null,
    stripe_payment_intent_id: paymentIntent?.id || null,
    amount_cents: amountCents,
    currency,
    status,
    failure_code: paymentIntent?.last_payment_error?.code || null,
    failure_message: paymentIntent?.last_payment_error?.message || null,
    paid_at: paymentIntent?.status === 'succeeded' ? toIsoTimestamp(rawPaidAt) : null,
    metadata: {
      supabase_user_id: userId,
      partner_signup: true,
      setup_intent_id: setupIntentId || null,
    },
    updated_at: new Date().toISOString(),
  };

  // PostgREST upsert cannot target our partial unique indexes reliably.
  // Use explicit lookup+update for payment intents, insert otherwise.
  if (paymentIntent?.id) {
    const { data: existing, error: findError } = await supabase
      .from('payments')
      .select('id')
      .eq('stripe_payment_intent_id', paymentIntent.id)
      .maybeSingle();

    if (findError) {
      throw new Error(`Failed to lookup existing payment record: ${findError.message}`);
    }

    if (existing?.id) {
      const { data, error } = await supabase
        .from('payments')
        .update(payload)
        .eq('id', existing.id)
        .select('id')
        .maybeSingle();

      if (error) {
        throw new Error(`Failed to update payment record: ${error.message}`);
      }

      return data?.id || null;
    }
  }

  const { data, error } = await supabase
    .from('payments')
    .insert(payload)
    .select('id')
    .maybeSingle();

  if (error) {
    throw new Error(`Failed to insert payment record: ${error.message}`);
  }

  return data?.id || null;
}

async function persistPartnerSignupBilling({
  stripe,
  userId,
  subscriptionId,
  paymentIntentId,
  setupIntentId,
}) {
  if (!userId) {
    return null;
  }

  let subscription = null;
  if (subscriptionId) {
    subscription = await stripe.subscriptions.retrieve(subscriptionId, {
      expand: ['latest_invoice.payment_intent'],
    });
  }

  let paymentIntent = null;
  if (paymentIntentId) {
    paymentIntent = await stripe.paymentIntents.retrieve(paymentIntentId);
  } else if (subscription?.latest_invoice?.payment_intent) {
    paymentIntent = subscription.latest_invoice.payment_intent;
  }

  const stripeCustomerId = String(
    paymentIntent?.customer
      || subscription?.customer
      || ''
  ).trim() || null;

  if (stripeCustomerId) {
    await saveProfileStripeCustomerId(userId, stripeCustomerId);
  }

  const subscriptionRecordId = await upsertSubscriptionRecord({
    userId,
    stripeCustomerId,
    subscription,
  });

  const paymentRecordId = await upsertPaymentRecord({
    userId,
    subscriptionRecordId,
    stripeCustomerId,
    stripeSubscriptionId: subscription?.id || subscriptionId || null,
    paymentIntent,
    setupIntentId,
  });

  return {
    stripeCustomerId,
    subscriptionRecordId,
    paymentRecordId,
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
    const userId = typeof req.body?.userId === 'string' ? req.body.userId.trim() : '';

    if (!paymentIntentId && !setupIntentId && !subscriptionId) {
      return res.status(400).json({ error: 'A paymentIntentId, setupIntentId, or subscriptionId is required.' });
    }

    let payload;

    if (paymentIntentId) {
      const paymentIntent = await stripe.paymentIntents.retrieve(paymentIntentId);
      const verified = paymentIntent?.status === 'succeeded';
      payload = {
        verified,
        type: 'payment_intent',
        id: paymentIntentId,
        status: paymentIntent?.status || null,
        message: verified ? 'Partner signup payment verified.' : 'Payment intent is not succeeded.',
      };
    } else if (setupIntentId) {
      const setupIntent = await stripe.setupIntents.retrieve(setupIntentId);
      const verified = setupIntent?.status === 'succeeded';
      payload = {
        verified,
        type: 'setup_intent',
        id: setupIntentId,
        status: setupIntent?.status || null,
        message: verified ? 'Partner signup payment method verified.' : 'Setup intent is not succeeded.',
      };
    } else {
      const subscription = await stripe.subscriptions.retrieve(subscriptionId);
      const verified = ['active', 'trialing'].includes(subscription?.status || '');
      payload = {
        verified,
        type: 'subscription',
        id: subscriptionId,
        status: subscription?.status || null,
        message: verified ? 'Partner signup subscription verified.' : 'Subscription is not active yet.',
      };
    }

    if (payload.verified && userId) {
      const persistence = await persistPartnerSignupBilling({
        stripe,
        userId,
        subscriptionId,
        paymentIntentId,
        setupIntentId,
      });

      payload = {
        ...payload,
        persistence,
      };
    }

    return res.status(200).json(payload);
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
