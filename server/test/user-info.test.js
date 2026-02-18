import * as chai from 'chai';
import sinon from 'sinon';
import request from 'supertest';
import express from 'express';

import userInfoRouter from '../routes/user-info.mjs';
import supabase from '../config/supabase.mjs';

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
    app.use('/user-info', userInfoRouter);
  });

  afterEach(() => {
    sinon.restore();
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

    const res = await request(app).get('/user-info/user-1/balance');

    expect(res.status).to.equal(200);
    expect(res.body).to.deep.equal({
      user_id: 'user-1',
      balance: 1250.5,
    });
  });

  it('GET /user-info/:userId/shares/:symbol -> 400 for invalid symbol', async () => {
    const fromStub = sinon.stub(supabase, 'from');

    const res = await request(app).get('/user-info/user-1/shares/TOOLONG');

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

    const res = await request(app).get('/user-info/user-1/shares/aapl');

    expect(res.status).to.equal(200);
    expect(res.body).to.deep.equal({
      user_id: 'user-1',
      symbol: 'AAPL',
      shares: 0,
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
      if (url.includes('/AAPL')) {
        return { ok: true, json: async () => ({ c: 100 }) };
      }

      if (url.includes('/MSFT')) {
        return { ok: true, json: async () => ({ c: 50 }) };
      }

      return { ok: false, status: 404, json: async () => ({}) };
    });

    const res = await request(app).get('/user-info/user-1/networth');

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

    const res = await request(app).get('/user-info/user-404/networth');

    expect(res.status).to.equal(404);
    expect(res.body).to.deep.equal({ Error: 'User not found' });
  });
});
