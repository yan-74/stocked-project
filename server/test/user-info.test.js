import * as chai from 'chai';
import sinon from 'sinon';
import request from 'supertest';
import express from 'express';

import userInfoRouter from '../routes/user-info.mjs';
import supabase from '../config/supabase.mjs';
import { cache60 } from '../middleware/cache-60.mjs';

const expect = chai.expect;

function makeJsonResponse(body, status = 200, headers = {}) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      'content-type': 'application/json',
      ...headers,
    },
  });
}

function configureFetchQueue(fetchStub, queue, quotePrices = {}) {
  fetchStub.callsFake(async (url) => {
    const requestUrl = String(url);

    if (requestUrl.includes('finnhub.io/api/v1/quote')) {
      const symbol = new URL(requestUrl).searchParams.get('symbol')?.toUpperCase() || '';
      const price = Number(quotePrices[symbol]);

      if (Number.isFinite(price) && price > 0) {
        return makeJsonResponse({ c: price });
      }

      return makeJsonResponse({ c: 100 });
    }

    const next = queue.shift();
    expect(next, `Unexpected REST call URL: ${requestUrl}`).to.exist;
    expect(requestUrl).to.include(`/rest/v1/${next.table}`);

    if (next.status === 204) {
      return new Response(null, { status: 204 });
    }

    return makeJsonResponse(next.body ?? {}, next.status ?? 200, next.headers ?? {});
  });
}

describe('User Info API', () => {
  let app;
  let fetchStub;

  before(() => {
    process.env.SUPABASE_URL ||= 'https://example.supabase.co';
    process.env.SUPABASE_ANON_KEY ||= 'test-anon-key';
    process.env.FINNHUB_API_KEY ||= 'test-finnhub-key';

    app = express();
    app.use(express.json());
    app.use('/user-info', userInfoRouter);
  });

  beforeEach(() => {
    cache60.flushAll();
    fetchStub = sinon.stub(globalThis, 'fetch').callsFake(async () => {
      throw new Error('Unexpected fetch call');
    });

    sinon.stub(supabase.auth, 'getUser').callsFake(async (token) => {
      if (token === 'test-token') {
        return { data: { user: { id: 'user-1' } }, error: null };
      }
      return { data: null, error: new Error('Invalid token') };
    });
  });

  afterEach(() => {
    sinon.restore();
  });

  it('GET /user-info/:userId/balance -> 401 without Authorization header', async () => {
    const res = await request(app).get('/user-info/user-1/balance');

    expect(res.status).to.equal(401);
    expect(fetchStub.called).to.equal(false);
  });

  it('GET /user-info/:userId/streak -> 403 when requesting another user', async () => {
    const res = await request(app)
      .get('/user-info/user-2/streak')
      .set('Authorization', 'Bearer test-token');

    expect(res.status).to.equal(403);
    expect(res.body).to.deep.equal({ Error: 'Forbidden' });
    expect(fetchStub.called).to.equal(false);
  });

  it('GET /user-info/:userId/streak -> 200 with streak data', async () => {
    const queue = [{ table: 'profiles', body: { current_streak: 5, last_active_date: '2026-03-06' } }];
    configureFetchQueue(fetchStub, queue);

    const res = await request(app)
      .get('/user-info/user-1/streak')
      .set('Authorization', 'Bearer test-token');

    expect(res.status).to.equal(200);
    expect(res.body).to.deep.equal({
      user_id: 'user-1',
      current_streak: 5,
      last_active_date: '2026-03-06',
    });
    expect(queue.length).to.equal(0);
  });

  it('GET /user-info/:userId/streak -> 200 with default zero streak when profile has no activity yet', async () => {
    const queue = [{ table: 'profiles', body: { current_streak: 0, last_active_date: null } }];
    configureFetchQueue(fetchStub, queue);

    const res = await request(app)
      .get('/user-info/user-1/streak')
      .set('Authorization', 'Bearer test-token');

    expect(res.status).to.equal(200);
    expect(res.body).to.deep.equal({
      user_id: 'user-1',
      current_streak: 0,
      last_active_date: null,
    });
    expect(queue.length).to.equal(0);
  });

  it('GET /user-info/:userId/valuation-history -> 403 when requesting another user', async () => {
    const res = await request(app)
      .get('/user-info/user-2/valuation-history?months=6&bucket=month')
      .set('Authorization', 'Bearer test-token');

    expect(res.status).to.equal(403);
    expect(res.body).to.deep.equal({ Error: 'Forbidden' });
    expect(fetchStub.called).to.equal(false);
  });

  it('GET /user-info/:userId/valuation-history -> 200 with monthly points', async () => {
    const queue = [
      {
        table: 'portfolio_valuation_history',
        body: [
          {
            snapshot_date: '2026-01-10',
            total_value: 100200,
            holdings_value: 200,
            cash_balance: 100000,
          },
          {
            snapshot_date: '2026-01-31',
            total_value: 100500,
            holdings_value: 500,
            cash_balance: 100000,
          },
          {
            snapshot_date: '2026-02-20',
            total_value: 100800,
            holdings_value: 800,
            cash_balance: 100000,
          },
        ],
      },
    ];
    configureFetchQueue(fetchStub, queue);

    const res = await request(app)
      .get('/user-info/user-1/valuation-history?months=6&bucket=month')
      .set('Authorization', 'Bearer test-token');

    expect(res.status).to.equal(200);
    expect(res.body).to.deep.equal({
      user_id: 'user-1',
      months: 6,
      bucket: 'month',
      points: [
        {
          time: '2026-01-01',
          value: 100500,
          holdings_value: 500,
          cash_balance: 100000,
        },
        {
          time: '2026-02-01',
          value: 100800,
          holdings_value: 800,
          cash_balance: 100000,
        },
      ],
    });
    expect(queue.length).to.equal(0);
  });

  it('GET /user-info/:userId/balance -> 200 with user balance', async () => {
    const queue = [{ table: 'profiles', body: { balance: 1250.5, starting_capital: 100000 } }];
    configureFetchQueue(fetchStub, queue);

    const res = await request(app).get('/user-info/user-1/balance').set('Authorization', 'Bearer test-token');

    expect(res.status).to.equal(200);
    expect(res.body).to.deep.equal({
      user_id: 'user-1',
      balance: 1250.5,
      starting_capital: 100000,
    });
    expect(queue.length).to.equal(0);
  });

  it('GET /user-info/:userId/shares/:symbol -> 400 for invalid symbol', async () => {
    const res = await request(app).get('/user-info/user-1/shares/TOOLONG').set('Authorization', 'Bearer test-token');

    expect(res.status).to.equal(400);
    expect(res.body).to.deep.equal({ Error: 'Invalid userId or stock symbol' });
    expect(fetchStub.called).to.equal(false);
  });

  it('GET /user-info/:userId/shares/:symbol -> 200 with 0 shares when no row exists', async () => {
    const queue = [{ table: 'portfolios', body: [] }];
    configureFetchQueue(fetchStub, queue);

    const res = await request(app).get('/user-info/user-1/shares/aapl').set('Authorization', 'Bearer test-token');

    expect(res.status).to.equal(200);
    expect(res.body).to.deep.equal({
      user_id: 'user-1',
      symbol: 'AAPL',
      shares: 0,
      last_valuation: 0,
    });
    expect(queue.length).to.equal(0);
  });

  it('GET /user-info/:userId/networth -> 200 with calculated net worth', async () => {
    const queue = [
      { table: 'profiles', body: { balance: 1000 } },
      {
        table: 'portfolios',
        body: [
          { stock_symbol: 'AAPL', quantity: 2 },
          { stock_symbol: 'MSFT', quantity: 3 },
          { stock_symbol: 'AAPL', quantity: 1 },
        ],
      },
    ];

    configureFetchQueue(fetchStub, queue, { AAPL: 100, MSFT: 50 });

    const res = await request(app).get('/user-info/user-1/networth').set('Authorization', 'Bearer test-token');

    expect(res.status).to.equal(200);
    expect(res.body).to.deep.equal({
      user_id: 'user-1',
      balance: 1000,
      holdings_value: 450,
      net_worth: 1450,
    });
    expect(queue.length).to.equal(0);
  });

  it('GET /user-info/:userId/networth -> 404 when user is missing', async () => {
    const queue = [
      { table: 'profiles', body: [] },
      { table: 'portfolios', body: [] },
    ];

    configureFetchQueue(fetchStub, queue);

    const res = await request(app).get('/user-info/user-404/networth').set('Authorization', 'Bearer test-token');

    expect(res.status).to.equal(404);
    expect(res.body).to.deep.equal({ Error: 'User not found' });
    expect(queue.length).to.equal(0);
  });

  it('GET /user-info/:userId/holdings -> 200 with holdings details', async () => {
    const queue = [
      { table: 'profiles', body: { id: 'user-1' } },
      {
        table: 'portfolios',
        body: [
          { stock_symbol: 'AAPL', quantity: 3, last_valuation: 420 },
          { stock_symbol: 'MSFT', quantity: 2, last_valuation: 460 },
        ],
      },
    ];

    configureFetchQueue(fetchStub, queue, { AAPL: 150, MSFT: 220 });

    const res = await request(app).get('/user-info/user-1/holdings').set('Authorization', 'Bearer test-token');

    expect(res.status).to.equal(200);
    expect(res.body).to.deep.equal({
      user_id: 'user-1',
      holdings: [
        {
          symbol: 'AAPL',
          shares: 3,
          current_price: 150,
          total_valuation: 450,
          last_valuation: 420,
          gain_loss: 30,
          gain_loss_percent: (30 / 420) * 100,
        },
        {
          symbol: 'MSFT',
          shares: 2,
          current_price: 220,
          total_valuation: 440,
          last_valuation: 460,
          gain_loss: -20,
          gain_loss_percent: (-20 / 460) * 100,
        },
      ],
    });
    expect(queue.length).to.equal(0);
  });

  it('GET /user-info/:userId/holdings -> 404 when user is missing', async () => {
    const queue = [{ table: 'profiles', body: [] }];
    configureFetchQueue(fetchStub, queue);

    const res = await request(app).get('/user-info/user-404/holdings').set('Authorization', 'Bearer test-token');

    expect(res.status).to.equal(404);
    expect(res.body).to.deep.equal({ Error: 'User not found' });
    expect(queue.length).to.equal(0);
  });

  it('GET /user-info/:userId/last-valuation -> 200 with saved valuation', async () => {
    const queue = [{ table: 'profiles', body: { last_valuation: 1337.25 } }];
    configureFetchQueue(fetchStub, queue);

    const res = await request(app).get('/user-info/user-1/last-valuation').set('Authorization', 'Bearer test-token');

    expect(res.status).to.equal(200);
    expect(res.body).to.deep.equal({
      user_id: 'user-1',
      last_valuation: 1337.25,
    });
    expect(queue.length).to.equal(0);
  });

  it('GET /user-info/:userId/last-valuation -> 404 when user is missing', async () => {
    const queue = [{ table: 'profiles', body: [] }];
    configureFetchQueue(fetchStub, queue);

    const res = await request(app).get('/user-info/user-404/last-valuation').set('Authorization', 'Bearer test-token');

    expect(res.status).to.equal(404);
    expect(res.body).to.deep.equal({ Error: 'User not found' });
    expect(queue.length).to.equal(0);
  });

  it('POST /user-info/:userId/last-valuation/refresh -> 200 and persists holdings valuation', async () => {
    const queue = [
      { table: 'profiles', body: { id: 'user-1' } },
      {
        table: 'portfolios',
        body: [
          { stock_symbol: 'AAPL', quantity: 2 },
          { stock_symbol: 'MSFT', quantity: 1 },
        ],
      },
      { table: 'profiles', body: { last_valuation: 400, balance: 100000 } },
      {
        table: 'portfolio_valuation_history',
        body: {
          user_id: 'user-1',
          snapshot_date: '2026-03-12',
          total_value: 100400,
          holdings_value: 400,
          cash_balance: 100000,
        },
      },
    ];

    configureFetchQueue(fetchStub, queue, { AAPL: 150, MSFT: 100 });

    const res = await request(app).post('/user-info/user-1/last-valuation/refresh').set('Authorization', 'Bearer test-token');

    expect(res.status).to.equal(200);
    expect(res.body).to.deep.equal({
      user_id: 'user-1',
      last_valuation: 400,
    });
    expect(queue.length).to.equal(0);
  });

  it('POST /user-info/:userId/last-valuation/refresh -> 404 when user is missing', async () => {
    const queue = [{ table: 'profiles', body: [] }];
    configureFetchQueue(fetchStub, queue);

    const res = await request(app).post('/user-info/user-404/last-valuation/refresh').set('Authorization', 'Bearer test-token');

    expect(res.status).to.equal(404);
    expect(res.body).to.deep.equal({ Error: 'User not found' });
    expect(queue.length).to.equal(0);
  });

  it('POST /user-info/:userId/last-valuation -> 400 for invalid last_valuation', async () => {
    const res = await request(app)
      .post('/user-info/user-1/last-valuation')
      .set('Authorization', 'Bearer test-token')
      .send({ last_valuation: 'invalid-number' });

    expect(res.status).to.equal(400);
    expect(res.body).to.deep.equal({ Error: 'Invalid last_valuation value' });
    expect(fetchStub.called).to.equal(false);
  });

  it('POST /user-info/:userId/last-valuation -> 200 after update', async () => {
    const queue = [
      { table: 'profiles', body: { last_valuation: 1900, balance: 98000 } },
      {
        table: 'portfolio_valuation_history',
        body: {
          user_id: 'user-1',
          snapshot_date: '2026-03-12',
          total_value: 99900,
          holdings_value: 1900,
          cash_balance: 98000,
        },
      },
    ];
    configureFetchQueue(fetchStub, queue);

    const res = await request(app)
      .post('/user-info/user-1/last-valuation')
      .set('Authorization', 'Bearer test-token')
      .send({ last_valuation: 1900 });

    expect(res.status).to.equal(200);
    expect(res.body).to.deep.equal({
      user_id: 'user-1',
      last_valuation: 1900,
    });
    expect(queue.length).to.equal(0);
  });

  it('POST /user-info/:userId/last-valuation -> 404 when user is missing', async () => {
    const queue = [
      {
        table: 'profiles',
        status: 406,
        body: {
          code: 'PGRST116',
          details: 'The result contains 0 rows',
          hint: null,
          message: 'JSON object requested, multiple (or no) rows returned',
        },
      },
    ];
    configureFetchQueue(fetchStub, queue);

    const res = await request(app)
      .post('/user-info/user-404/last-valuation')
      .set('Authorization', 'Bearer test-token')
      .send({ last_valuation: 1 });

    expect(res.status).to.equal(404);
    expect(res.body).to.deep.equal({ Error: 'User not found' });
    expect(queue.length).to.equal(0);
  });

  it('POST /user-info/:userId/reset-balance -> 401 without Authorization header', async () => {
    const res = await request(app).post('/user-info/user-1/reset-balance');

    expect(res.status).to.equal(401);
    expect(fetchStub.called).to.equal(false);
  });

  it('POST /user-info/:userId/reset-balance -> 200 and resets balance and portfolio', async () => {
    const queue = [
      { table: 'profiles', body: { id: 'user-1' } },
      { table: 'portfolios', status: 204 },
      { table: 'profiles', body: { balance: 100000, last_valuation: 0 } },
      {
        table: 'portfolio_valuation_history',
        body: {
          user_id: 'user-1',
          snapshot_date: '2026-03-12',
          total_value: 100000,
          holdings_value: 0,
          cash_balance: 100000,
        },
      },
    ];
    configureFetchQueue(fetchStub, queue);

    const res = await request(app)
      .post('/user-info/user-1/reset-balance')
      .set('Authorization', 'Bearer test-token');

    expect(res.status).to.equal(200);
    expect(res.body).to.deep.equal({
      user_id: 'user-1',
      balance: 100000,
      last_valuation: 0,
      message: 'Balance reset successfully',
    });
    expect(queue.length).to.equal(0);
  });

  it('POST /user-info/:userId/reset-balance -> 404 when user not found', async () => {
    const queue = [{ table: 'profiles', body: [] }];
    configureFetchQueue(fetchStub, queue);

    const res = await request(app)
      .post('/user-info/user-404/reset-balance')
      .set('Authorization', 'Bearer test-token');

    expect(res.status).to.equal(404);
    expect(res.body).to.deep.equal({ Error: 'User not found' });
    expect(queue.length).to.equal(0);
  });
});
