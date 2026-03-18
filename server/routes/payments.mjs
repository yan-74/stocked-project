import express from 'express';
import Stripe from 'stripe';
import process from 'node:process';
import { ensureAuth } from '../middleware/ensure-auth.mjs';

const router = express.Router();

router.use(ensureAuth);

function getStripeClient() {
  const secretKey = process.env.STRIPE_SECRET_KEY;

  if (!secretKey) {
    throw new Error('STRIPE_SECRET_KEY is not configured');
  }

  return new Stripe(secretKey);
}

function normalizeMode(mode) {
  const normalized = String(mode || '').trim().toLowerCase();
  if (normalized === 'payment') return 'payment';
  return 'subscription';
}

router.post('/create-intent', async (req, res) => {
  try {
    const mode = normalizeMode(req.body?.mode);
    const currency = String(req.body?.currency || 'usd').trim().toLowerCase();
    const amountCents = Number(req.body?.amountCents);
    const userId = req.user?.id;
    const email = req.user?.email || null;

    if (!userId) {
      return res.status(401).json({ error: 'Unauthorized user context' });
    }

    const stripe = getStripeClient();

    // Keep customer metadata tied to the Supabase auth user id.
    const customer = await stripe.customers.create({
      email,
      metadata: {
        supabase_user_id: userId,
      },
    });

    if (mode === 'payment') {
      if (!Number.isFinite(amountCents) || amountCents <= 0) {
        return res.status(400).json({ error: 'amountCents must be a positive integer for payment mode' });
      }

      const paymentIntent = await stripe.paymentIntents.create({
        amount: Math.round(amountCents),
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

    const monthlyPriceId = process.env.STRIPE_PRICE_ID_MONTHLY;
    if (!monthlyPriceId) {
      return res.status(500).json({ error: 'STRIPE_PRICE_ID_MONTHLY is not configured' });
    }

    const subscription = await stripe.subscriptions.create({
      customer: customer.id,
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
      metadata: {
        supabase_user_id: userId,
      },
    });

    const paymentIntent = subscription.latest_invoice?.payment_intent;
    const confirmationSecret = subscription.latest_invoice?.confirmation_secret?.client_secret;
    const setupIntent = subscription.pending_setup_intent;

    const paymentClientSecret = confirmationSecret || paymentIntent?.client_secret || null;
    const setupClientSecret = setupIntent?.client_secret || null;
    const clientSecret = paymentClientSecret || setupClientSecret;
    const intentType = paymentClientSecret ? 'payment' : (setupClientSecret ? 'setup' : null);

    if (!clientSecret && ['active', 'trialing'].includes(subscription.status)) {
      // Some plans/trials do not require immediate checkout confirmation.
      return res.status(200).json({
        mode,
        checkoutRequired: false,
        customerId: customer.id,
        subscriptionId: subscription.id,
        status: subscription.status,
        message: 'Subscription created without immediate payment confirmation.',
      });
    }

    if (!clientSecret) {
      return res.status(500).json({
        error: `Stripe did not return a client secret for subscription status: ${subscription.status}`,
      });
    }

    return res.status(200).json({
      mode,
      clientSecret,
      intentType,
      checkoutRequired: true,
      customerId: customer.id,
      subscriptionId: subscription.id,
      paymentIntentId: paymentIntent?.id || null,
      setupIntentId: setupIntent?.id || null,
      status: subscription.status,
    });
  } catch (error) {
    return res.status(500).json({ error: error.message || 'Failed to create Stripe intent' });
  }
});

export default router;
