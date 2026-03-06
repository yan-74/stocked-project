import * as chai from 'chai';
import sinon from 'sinon';
import request from 'supertest';
import express from 'express';

import userInfoRouter from '../routes/user-info.mjs';
import supabase from '../config/supabase.mjs';
import { cache60 } from '../middleware/cache-60.mjs';

const expect = chai.expect;

function makeEqChain(terminals = {}) {
  const chain = {
    eq: sinon.stub().callsFake(() => chain),
    ...terminals,
  };
  return chain;
}

describe('User Info API', () => {
  let app;

  before(() => {
    app = express();
    app.use(express.json());
    app.use('/user-info', userInfoRouter);
  });

  beforeEach(() => {
    cache60.flushAll();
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
    const fromStub = sinon.stub(supabase, 'from');

    const res = await request(app).get('/user-info/user-1/balance');

    expect(res.status).to.equal(401);
    expect(fromStub.called).to.equal(false);
  });

  it('GET /user-info/:userId/streak -> 403 when requesting another user', async () => {
    const fromStub = sinon.stub(supabase, 'from');

    const res = await request(app)
      .get('/user-info/user-2/streak')
      .set('Authorization', 'Bearer test-token');

    expect(res.status).to.equal(403);
    expect(res.body).to.deep.equal({ Error: 'Forbidden' });
    expect(fromStub.called).to.equal(false);
  });

  it('GET /user-info/:userId/streak -> 200 with streak data', async () => {
    const fromStub = sinon.stub(supabase, 'from');

    fromStub.callsFake((table) => {
      expect(table).to.equal('profiles');
      return {
        select: () =>
          makeEqChain({
            maybeSingle: async () => ({
              data: { current_streak: 5, last_active_date: '2026-03-06' },
              error: null
            }),
          }),
      };
    });

    const res = await request(app)
      .get('/user-info/user-1/streak')
      .set('Authorization', 'Bearer test-token');

    expect(res.status).to.equal(200);
    expect(res.body).to.deep.equal({
      user_id: 'user-1',
      current_streak: 5,
      last_active_date: '2026-03-06'
    });
  });

  it('GET /user-info/:userId/streak -> 200 with default zero streak when profile has no activity yet', async () => {
    const fromStub = sinon.stub(supabase, 'from');

    fromStub.callsFake((table) => {
      expect(table).to.equal('profiles');
      return {
        select: () =>
          makeEqChain({
            maybeSingle: async () => ({
              data: { current_streak: 0, last_active_date: null },
              error: null
            }),
          }),
      };
    });

    const res = await request(app)
      .get('/user-info/user-1/streak')
      .set('Authorization', 'Bearer test-token');

    expect(res.status).to.equal(200);
    expect(res.body).to.deep.equal({
      user_id: 'user-1',
      current_streak: 0,
      last_active_date: null
    });
  });

  it('GET /user-info/:userId/balance -> 200 with user balance', async () => {
    const fromStub = sinon.stub(supabase, 'from');

    fromStub.callsFake((table) => {
      expect(table).to.equal('profiles');
      return {
        select: () =>
          makeEqChain({
            maybeSingle: async () => ({ data: { balance: 1250.5 }, error: null }),
          }),
      };
    });

    const res = await request(app).get('/user-info/user-1/balance').set('Authorization', 'Bearer test-token');

    expect(res.status).to.equal(200);
    expect(res.body).to.deep.equal({
      user_id: 'user-1',
      balance: 1250.5,
    });
  });

  it('GET /user-info/:userId/shares/:symbol -> 400 for invalid symbol', async () => {
    const fromStub = sinon.stub(supabase, 'from');

    const res = await request(app).get('/user-info/user-1/shares/TOOLONG').set('Authorization', 'Bearer test-token');

    expect(res.status).to.equal(400);
    expect(res.body).to.deep.equal({ Error: 'Invalid userId or stock symbol' });
    expect(fromStub.called).to.equal(false);
  });

  it('GET /user-info/:userId/shares/:symbol -> 200 with 0 shares when no row exists', async () => {
    const fromStub = sinon.stub(supabase, 'from');

    fromStub.callsFake((table) => {
      expect(table).to.equal('portfolios');
      return {
        select: () =>
          makeEqChain({
            maybeSingle: async () => ({ data: null, error: null }),
          }),
      };
    });

    const res = await request(app).get('/user-info/user-1/shares/aapl').set('Authorization', 'Bearer test-token');

    expect(res.status).to.equal(200);
    expect(res.body).to.deep.equal({
      user_id: 'user-1',
      symbol: 'AAPL',
      shares: 0,
      last_valuation: 0,
    });
  });

  it('GET /user-info/:userId/networth -> 200 with calculated net worth', async () => {
    const fromStub = sinon.stub(supabase, 'from');

    const profilesBuilder = {
      select: () =>
        makeEqChain({
          maybeSingle: async () => ({ data: { balance: 1000 }, error: null }),
        }),
    };

    const portfoliosBuilder = {
      select: () => ({
        eq: async () => ({
          data: [
            { stock_symbol: 'AAPL', quantity: 2 },
            { stock_symbol: 'MSFT', quantity: 3 },
            { stock_symbol: 'AAPL', quantity: 1 },
          ],
          error: null,
        }),
      }),
    };

    fromStub.callsFake((table) => {
      if (table === 'profiles') return profilesBuilder;
      if (table === 'portfolios') return portfoliosBuilder;
      throw new Error(`Unexpected table ${table}`);
    });

    const fetchStub = sinon.stub(globalThis, 'fetch').callsFake(async (url) => {
      if (url.includes('symbol=AAPL')) {
        return { ok: true, json: async () => ({ c: 100 }) };
      }

      if (url.includes('symbol=MSFT')) {
        return { ok: true, json: async () => ({ c: 50 }) };
      }

      return { ok: false, status: 404, json: async () => ({}) };
    });

    const res = await request(app).get('/user-info/user-1/networth').set('Authorization', 'Bearer test-token');

    expect(res.status).to.equal(200);
    expect(res.body).to.deep.equal({
      user_id: 'user-1',
      balance: 1000,
      holdings_value: 450,
      net_worth: 1450,
    });

    expect(fetchStub.callCount).to.equal(2);
  });

  it('GET /user-info/:userId/networth -> 404 when user is missing', async () => {
    const fromStub = sinon.stub(supabase, 'from');

    const profilesBuilder = {
      select: () =>
        makeEqChain({
          maybeSingle: async () => ({ data: null, error: null }),
        }),
    };

    const portfoliosBuilder = {
      select: () => ({
        eq: async () => ({ data: [], error: null }),
      }),
    };

    fromStub.callsFake((table) => {
      if (table === 'profiles') return profilesBuilder;
      if (table === 'portfolios') return portfoliosBuilder;
      throw new Error(`Unexpected table ${table}`);
    });

    const res = await request(app).get('/user-info/user-404/networth').set('Authorization', 'Bearer test-token');

    expect(res.status).to.equal(404);
    expect(res.body).to.deep.equal({ Error: 'User not found' });
  });

  it('GET /user-info/:userId/holdings -> 200 with holdings details', async () => {
    const fromStub = sinon.stub(supabase, 'from');

    const profilesBuilder = {
      select: () =>
        makeEqChain({
          maybeSingle: async () => ({ data: { id: 'user-1' }, error: null }),
        }),
    };

    const portfoliosBuilder = {
      select: () => ({
        eq: async () => ({
          data: [
            { stock_symbol: 'AAPL', quantity: 3, last_valuation: 420 },
            { stock_symbol: 'MSFT', quantity: 2, last_valuation: 460 },
          ],
          error: null,
        }),
      }),
    };

    fromStub.callsFake((table) => {
      if (table === 'profiles') return profilesBuilder;
      if (table === 'portfolios') return portfoliosBuilder;
      throw new Error(`Unexpected table ${table}`);
    });

    sinon.stub(globalThis, 'fetch').callsFake(async (url) => {
      if (url.includes('symbol=AAPL')) {
        return { ok: true, json: async () => ({ c: 150 }) };
      }

      if (url.includes('symbol=MSFT')) {
        return { ok: true, json: async () => ({ c: 220 }) };
      }

      return { ok: false, status: 404, json: async () => ({}) };
    });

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
  });

  it('GET /user-info/:userId/holdings -> 404 when user is missing', async () => {
    const fromStub = sinon.stub(supabase, 'from');

    const profilesBuilder = {
      select: () =>
        makeEqChain({
          maybeSingle: async () => ({ data: null, error: null }),
        }),
    };

    const portfoliosBuilder = {
      select: () => ({
        eq: async () => ({ data: [], error: null }),
      }),
    };

    fromStub.callsFake((table) => {
      if (table === 'profiles') return profilesBuilder;
      if (table === 'portfolios') return portfoliosBuilder;
      throw new Error(`Unexpected table ${table}`);
    });

    const res = await request(app).get('/user-info/user-404/holdings').set('Authorization', 'Bearer test-token');

    expect(res.status).to.equal(404);
    expect(res.body).to.deep.equal({ Error: 'User not found' });
  });

  it('GET /user-info/:userId/last-valuation -> 200 with saved valuation', async () => {
    const fromStub = sinon.stub(supabase, 'from');

    fromStub.callsFake((table) => {
      expect(table).to.equal('profiles');
      return {
        select: () =>
          makeEqChain({
            maybeSingle: async () => ({ data: { last_valuation: 1337.25 }, error: null }),
          }),
      };
    });

    const res = await request(app).get('/user-info/user-1/last-valuation').set('Authorization', 'Bearer test-token');

    expect(res.status).to.equal(200);
    expect(res.body).to.deep.equal({
      user_id: 'user-1',
      last_valuation: 1337.25,
    });
  });

  it('GET /user-info/:userId/last-valuation -> 404 when user is missing', async () => {
    const fromStub = sinon.stub(supabase, 'from');

    fromStub.callsFake((table) => {
      expect(table).to.equal('profiles');
      return {
        select: () =>
          makeEqChain({
            maybeSingle: async () => ({ data: null, error: null }),
          }),
      };
    });

    const res = await request(app).get('/user-info/user-404/last-valuation').set('Authorization', 'Bearer test-token');

    expect(res.status).to.equal(404);
    expect(res.body).to.deep.equal({ Error: 'User not found' });
  });

  it('POST /user-info/:userId/last-valuation/refresh -> 200 and persists holdings valuation', async () => {
    const fromStub = sinon.stub(supabase, 'from');

    const profilesBuilder = {
      select: () => {
        const maybeSingleChain = {
          eq: sinon.stub().callsFake(() => maybeSingleChain),
          maybeSingle: async () => ({ data: { id: 'user-1' }, error: null }),
        };

        return maybeSingleChain;
      },
      update: () => {
        const updateChain = {
          eq: sinon.stub().callsFake(() => updateChain),
          select: sinon.stub().callsFake(() => updateChain),
          maybeSingle: async () => ({ data: { last_valuation: 400 }, error: null }),
        };

        return updateChain;
      },
    };

    const portfoliosBuilder = {
      select: () => ({
        eq: async () => ({
          data: [
            { stock_symbol: 'AAPL', quantity: 2 },
            { stock_symbol: 'MSFT', quantity: 1 },
          ],
          error: null,
        }),
      }),
    };

    fromStub.callsFake((table) => {
      if (table === 'profiles') return profilesBuilder;
      if (table === 'portfolios') return portfoliosBuilder;
      throw new Error(`Unexpected table ${table}`);
    });

    sinon.stub(globalThis, 'fetch').callsFake(async (url) => {
      if (url.includes('symbol=AAPL')) {
        return { ok: true, json: async () => ({ c: 150 }) };
      }

      if (url.includes('symbol=MSFT')) {
        return { ok: true, json: async () => ({ c: 100 }) };
      }

      return { ok: false, status: 404, json: async () => ({}) };
    });

    const res = await request(app).post('/user-info/user-1/last-valuation/refresh').set('Authorization', 'Bearer test-token');

    expect(res.status).to.equal(200);
    expect(res.body).to.deep.equal({
      user_id: 'user-1',
      last_valuation: 400,
    });
  });

  it('POST /user-info/:userId/last-valuation/refresh -> 404 when user is missing', async () => {
    const fromStub = sinon.stub(supabase, 'from');

    const profilesBuilder = {
      select: () =>
        makeEqChain({
          maybeSingle: async () => ({ data: null, error: null }),
        }),
    };

    fromStub.callsFake((table) => {
      if (table === 'profiles') return profilesBuilder;
      throw new Error(`Unexpected table ${table}`);
    });

    const res = await request(app).post('/user-info/user-404/last-valuation/refresh').set('Authorization', 'Bearer test-token');

    expect(res.status).to.equal(404);
    expect(res.body).to.deep.equal({ Error: 'User not found' });
  });

  it('POST /user-info/:userId/last-valuation -> 400 for invalid last_valuation', async () => {
    const fromStub = sinon.stub(supabase, 'from');

    const res = await request(app)
      .post('/user-info/user-1/last-valuation')
      .set('Authorization', 'Bearer test-token')
      .send({ last_valuation: 'invalid-number' });

    expect(res.status).to.equal(400);
    expect(res.body).to.deep.equal({ Error: 'Invalid last_valuation value' });
    expect(fromStub.called).to.equal(false);
  });

  it('POST /user-info/:userId/last-valuation -> 200 after update', async () => {
    const fromStub = sinon.stub(supabase, 'from');

    fromStub.callsFake((table) => {
      expect(table).to.equal('profiles');
      const chain = {
        eq: sinon.stub().callsFake(() => chain),
        select: sinon.stub().callsFake(() => chain),
        maybeSingle: async () => ({ data: { last_valuation: 1900 }, error: null }),
      };

      return {
        update: sinon.stub().callsFake((payload) => {
          expect(payload).to.deep.equal({ last_valuation: 1900 });
          return chain;
        }),
      };
    });

    const res = await request(app)
      .post('/user-info/user-1/last-valuation')
      .set('Authorization', 'Bearer test-token')
      .send({ last_valuation: 1900 });

    expect(res.status).to.equal(200);
    expect(res.body).to.deep.equal({
      user_id: 'user-1',
      last_valuation: 1900,
    });
  });

  it('POST /user-info/:userId/last-valuation -> 404 when user is missing', async () => {
    const fromStub = sinon.stub(supabase, 'from');

    fromStub.callsFake((table) => {
      expect(table).to.equal('profiles');
      const chain = {
        eq: sinon.stub().callsFake(() => chain),
        select: sinon.stub().callsFake(() => chain),
        maybeSingle: async () => ({ data: null, error: null }),
      };

      return {
        update: sinon.stub().returns(chain),
      };
    });

    const res = await request(app)
      .post('/user-info/user-404/last-valuation')
      .set('Authorization', 'Bearer test-token')
      .send({ last_valuation: 1 });

    expect(res.status).to.equal(404);
    expect(res.body).to.deep.equal({ Error: 'User not found' });
  });

  it('POST /user-info/:userId/reset-balance -> 401 without Authorization header', async () => {
    const fromStub = sinon.stub(supabase, 'from');

    const res = await request(app).post('/user-info/user-1/reset-balance');

    expect(res.status).to.equal(401);
    expect(fromStub.called).to.equal(false);
  });

  it('POST /user-info/:userId/reset-balance -> 200 and resets balance and portfolio', async () => {
    const fromStub = sinon.stub(supabase, 'from');

    let deleteCalledForPortfolios = false;

    fromStub.callsFake((table) => {
      if (table === 'profiles') {
        // First call is to verify user exists
        const selectChain = {
          eq: sinon.stub().callsFake(() => selectChain),
          select: sinon.stub().callsFake(() => selectChain),
          maybeSingle: async () => ({ data: { id: 'user-1' }, error: null }),
        };

        // Second call is to update balance
        const updateChain = {
          eq: sinon.stub().callsFake(() => updateChain),
          select: sinon.stub().callsFake(() => updateChain),
          maybeSingle: async () => ({ 
            data: { balance: 100000, last_valuation: 0 }, 
            error: null 
          }),
        };

        let callCount = 0;
        return {
          select: () => {
            callCount++;
            if (callCount === 1) return selectChain;
            return selectChain;
          },
          update: sinon.stub().returns(updateChain),
        };
      }

      if (table === 'portfolios') {
        deleteCalledForPortfolios = true;
        return {
          delete: () => ({
            eq: async () => ({ error: null }),
          }),
        };
      }

      throw new Error(`Unexpected table ${table}`);
    });

    const res = await request(app)
      .post('/user-info/user-1/reset-balance')
      .set('Authorization', 'Bearer test-token');

    expect(res.status).to.equal(200);
    expect(res.body).to.deep.equal({
      user_id: 'user-1',
      balance: 100000,
      last_valuation: 0,
      message: 'Balance reset successfully'
    });
    expect(deleteCalledForPortfolios).to.equal(true);
  });

  it('POST /user-info/:userId/reset-balance -> 404 when user not found', async () => {
    const fromStub = sinon.stub(supabase, 'from');

    fromStub.callsFake((table) => {
      expect(table).to.equal('profiles');
      return {
        select: () =>
          makeEqChain({
            maybeSingle: async () => ({ data: null, error: null }),
          }),
      };
    });

    const res = await request(app)
      .post('/user-info/user-404/reset-balance')
      .set('Authorization', 'Bearer test-token');

    expect(res.status).to.equal(404);
    expect(res.body).to.deep.equal({ Error: 'User not found' });
  });
});
