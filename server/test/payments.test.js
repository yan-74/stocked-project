import * as chai from 'chai';
import sinon from 'sinon';
import request from 'supertest';
import express from 'express';

import paymentsRouter, {
  __setStripeClientFactoryForTests,
  __resetStripeClientFactoryForTests,
} from '../routes/payments.mjs';
import supabase from '../config/supabase.mjs';

const expect = chai.expect;

function buildStripeStub() {
  return {
    customers: {
      create: sinon.stub().resolves({ id: 'cus_test_123' }),
    },
    subscriptions: {
      create: sinon.stub().resolves({
        id: 'sub_test_123',
        status: 'incomplete',
        latest_invoice: {
          payment_intent: {
            id: 'pi_test_123',
            client_secret: 'pi_secret_test_123',
          },
          confirmation_secret: {
            client_secret: 'cs_test_123',
          },
        },
        pending_setup_intent: null,
      }),
      retrieve: sinon.stub().resolves({
        id: 'sub_test_123',
        customer: 'cus_test_123',
        status: 'active',
      }),
    },
    paymentIntents: {
      create: sinon.stub().resolves({
        id: 'pi_test_123',
        client_secret: 'pi_secret_test_123',
      }),
      retrieve: sinon.stub().resolves({
        id: 'pi_test_123',
        customer: 'cus_test_123',
        amount: 0,
        amount_received: 0,
        currency: 'usd',
        status: 'succeeded',
      }),
    },
    setupIntents: {
      retrieve: sinon.stub().resolves({
        id: 'seti_test_123',
        status: 'succeeded',
      }),
    },
  };
}

function stubProfilesStripeCustomerId(initialValues = {}) {
  const store = new Map(Object.entries(initialValues));

  const fromStub = sinon.stub(supabase, 'from').callsFake((tableName) => {
    if (tableName !== 'profiles') {
      throw new Error(`Unexpected table requested in test: ${tableName}`);
    }

    return {
      select: (columns) => {
        if (columns !== 'stripe_customer_id') {
          throw new Error(`Unexpected select columns in test: ${columns}`);
        }

        return {
          eq: (field, userId) => {
            if (field !== 'id') {
              throw new Error(`Unexpected filter field in test: ${field}`);
            }

            return {
              maybeSingle: async () => ({
                data: { stripe_customer_id: store.get(userId) ?? null },
                error: null,
              }),
            };
          },
        };
      },
      update: (values) => ({
        eq: (field, userId) => {
          if (field !== 'id') {
            throw new Error(`Unexpected update filter field in test: ${field}`);
          }

          store.set(userId, values.stripe_customer_id);

          return {
            select: (selectColumns) => {
              if (selectColumns !== 'id') {
                throw new Error(`Unexpected update select columns in test: ${selectColumns}`);
              }

              return {
                maybeSingle: async () => ({
                  data: { id: userId },
                  error: null,
                }),
              };
            },
          };
        },
      }),
    };
  });

  return {
    fromStub,
    store,
  };
}

describe('Payments routes', () => {
  let app;
  let stripeStub;

  before(() => {
    app = express();
    app.use(express.json());
    app.use('/api/payments', paymentsRouter);
  });

  beforeEach(() => {
    process.env.STRIPE_SECRET_KEY = 'sk_test_dummy';
    process.env.STRIPE_PRICE_ID_MONTHLY = 'price_test_monthly';

    stripeStub = buildStripeStub();
    __setStripeClientFactoryForTests(() => stripeStub);
  });

  afterEach(() => {
    __resetStripeClientFactoryForTests();
    sinon.restore();
  });

  it('POST /api/payments/create-partner-signup-intent -> returns subscription checkout payload', async () => {
    const res = await request(app)
      .post('/api/payments/create-partner-signup-intent')
      .send({ email: 'partner@example.com' });

    expect(res.status).to.equal(200);
    expect(res.body).to.include({
      checkoutRequired: true,
      subscriptionId: 'sub_test_123',
      customerId: 'cus_test_123',
    });
    expect(res.body).to.have.property('clientSecret', 'cs_test_123');

    expect(stripeStub.customers.create.calledOnce).to.equal(true);
    expect(stripeStub.customers.create.firstCall.args[0]).to.deep.equal({
      email: 'partner@example.com',
      metadata: {
        partner_signup: 'true',
      },
    });

    expect(stripeStub.subscriptions.create.calledOnce).to.equal(true);
  });

  it('POST /api/payments/verify-partner-signup-payment -> returns 400 when no verification id is provided', async () => {
    const res = await request(app)
      .post('/api/payments/verify-partner-signup-payment')
      .send({});

    expect(res.status).to.equal(400);
    expect(res.body).to.have.property('error', 'A paymentIntentId, setupIntentId, or subscriptionId is required.');
  });

  it('POST /api/payments/verify-partner-signup-payment -> verifies payment intent success', async () => {
    const res = await request(app)
      .post('/api/payments/verify-partner-signup-payment')
      .send({ paymentIntentId: 'pi_test_123' });

    expect(res.status).to.equal(200);
    expect(res.body).to.deep.equal({
      verified: true,
      type: 'payment_intent',
      id: 'pi_test_123',
      status: 'succeeded',
      message: 'Partner signup payment verified.',
    });
    expect(stripeStub.paymentIntents.retrieve.calledOnceWithExactly('pi_test_123')).to.equal(true);
  });

  it('POST /api/payments/verify-partner-signup-payment -> persists partner billing records when userId is provided', async () => {
    const fromStub = sinon.stub(supabase, 'from');

    fromStub.callsFake((tableName) => {
      if (tableName === 'profiles') {
        return {
          update: (values) => ({
            eq: (field, userId) => {
              expect(field).to.equal('id');
              expect(userId).to.equal('user-1');
              expect(values).to.deep.equal({ stripe_customer_id: 'cus_test_123' });
              return {
                select: (columns) => {
                  expect(columns).to.equal('id');
                  return {
                    maybeSingle: async () => ({ data: { id: 'user-1' }, error: null }),
                  };
                },
              };
            },
          }),
        };
      }

      if (tableName === 'subscriptions') {
        return {
          upsert: (values, options) => {
            expect(options).to.deep.equal({ onConflict: 'stripe_subscription_id' });
            expect(values).to.include({
              user_id: 'user-1',
              stripe_customer_id: 'cus_test_123',
              stripe_subscription_id: 'sub_test_123',
              status: 'active',
            });
            return {
              select: (columns) => {
                expect(columns).to.equal('id');
                return {
                  maybeSingle: async () => ({ data: { id: 99 }, error: null }),
                };
              },
            };
          },
        };
      }

      if (tableName === 'payments') {
        return {
          select: (columns) => {
            expect(columns).to.equal('id');
            return {
              eq: (field, value) => {
                expect(field).to.equal('stripe_payment_intent_id');
                expect(value).to.equal('pi_test_123');
                return {
                  maybeSingle: async () => ({ data: null, error: null }),
                };
              },
            };
          },
          insert: (values) => {
            expect(values).to.include({
              user_id: 'user-1',
              subscription_id: 99,
              stripe_customer_id: 'cus_test_123',
              stripe_subscription_id: 'sub_test_123',
              stripe_payment_intent_id: 'pi_test_123',
              amount_cents: 0,
              currency: 'usd',
              status: 'succeeded',
            });
            return {
              select: (columns) => {
                expect(columns).to.equal('id');
                return {
                  maybeSingle: async () => ({ data: { id: 123 }, error: null }),
                };
              },
            };
          },
        };
      }

      throw new Error(`Unexpected table requested in test: ${tableName}`);
    });

    const res = await request(app)
      .post('/api/payments/verify-partner-signup-payment')
      .send({ paymentIntentId: 'pi_test_123', subscriptionId: 'sub_test_123', userId: 'user-1' });

    expect(res.status).to.equal(200);
    expect(res.body).to.include({
      verified: true,
      type: 'payment_intent',
      id: 'pi_test_123',
      status: 'succeeded',
    });
    expect(res.body).to.have.nested.property('persistence.stripeCustomerId', 'cus_test_123');
    expect(res.body).to.have.nested.property('persistence.subscriptionRecordId', 99);
    expect(res.body).to.have.nested.property('persistence.paymentRecordId', 123);
  });

  it('POST /api/payments/create-intent -> returns 401 when auth header is missing', async () => {
    const res = await request(app)
      .post('/api/payments/create-intent')
      .send({ mode: 'payment', amountCents: 1000, currency: 'usd' });

    expect(res.status).to.equal(401);
    expect(res.body).to.have.property('error', 'Missing or invalid Authorization header');
  });

  it('POST /api/payments/create-intent -> returns 400 for invalid payment amount', async () => {
    sinon.stub(supabase.auth, 'getUser').resolves({
      data: { user: { id: 'user-1', email: 'user@example.com' } },
      error: null,
    });
    stubProfilesStripeCustomerId();

    const res = await request(app)
      .post('/api/payments/create-intent')
      .set('Authorization', 'Bearer valid-token')
      .send({ mode: 'payment', amountCents: 0, currency: 'usd' });

    expect(res.status).to.equal(400);
    expect(res.body).to.have.property('error', 'amountCents must be a positive integer for payment mode');
    expect(stripeStub.customers.create.called).to.equal(false);
  });

  it('POST /api/payments/create-intent -> returns 400 when payment amount is decimal', async () => {
    sinon.stub(supabase.auth, 'getUser').resolves({
      data: { user: { id: 'user-1', email: 'user@example.com' } },
      error: null,
    });
    stubProfilesStripeCustomerId();

    const res = await request(app)
      .post('/api/payments/create-intent')
      .set('Authorization', 'Bearer valid-token')
      .send({ mode: 'payment', amountCents: 1234.56, currency: 'usd' });

    expect(res.status).to.equal(400);
    expect(res.body).to.have.property('error', 'amountCents must be a positive integer for payment mode');
    expect(stripeStub.customers.create.called).to.equal(false);
    expect(stripeStub.paymentIntents.create.called).to.equal(false);
  });

  it('POST /api/payments/create-intent -> creates one-time payment intent for authenticated users', async () => {
    sinon.stub(supabase.auth, 'getUser').resolves({
      data: { user: { id: 'user-1', email: 'user@example.com' } },
      error: null,
    });
    const profilesRepo = stubProfilesStripeCustomerId();

    const res = await request(app)
      .post('/api/payments/create-intent')
      .set('Authorization', 'Bearer valid-token')
      .send({ mode: 'payment', amountCents: 1234, currency: 'USD' });

    expect(res.status).to.equal(200);
    expect(res.body).to.deep.equal({
      mode: 'payment',
      clientSecret: 'pi_secret_test_123',
      paymentIntentId: 'pi_test_123',
      customerId: 'cus_test_123',
    });

    expect(stripeStub.customers.create.calledOnce).to.equal(true);
    expect(stripeStub.paymentIntents.create.calledOnce).to.equal(true);
    expect(stripeStub.paymentIntents.create.firstCall.args[0]).to.deep.equal({
      amount: 1234,
      currency: 'usd',
      customer: 'cus_test_123',
      automatic_payment_methods: {
        enabled: true,
      },
      metadata: {
        supabase_user_id: 'user-1',
      },
    });
    expect(profilesRepo.store.get('user-1')).to.equal('cus_test_123');
  });

  it('POST /api/payments/create-intent -> reuses saved Stripe customer id from profile', async () => {
    sinon.stub(supabase.auth, 'getUser').resolves({
      data: { user: { id: 'user-1', email: 'user@example.com' } },
      error: null,
    });
    stubProfilesStripeCustomerId({ 'user-1': 'cus_existing_999' });

    const res = await request(app)
      .post('/api/payments/create-intent')
      .set('Authorization', 'Bearer valid-token')
      .send({ mode: 'payment', amountCents: 2300, currency: 'usd' });

    expect(res.status).to.equal(200);
    expect(stripeStub.customers.create.called).to.equal(false);
    expect(stripeStub.paymentIntents.create.calledOnce).to.equal(true);
    expect(stripeStub.paymentIntents.create.firstCall.args[0]).to.include({
      amount: 2300,
      customer: 'cus_existing_999',
      currency: 'usd',
    });
  });
});
