import * as chai from 'chai';
import sinon from 'sinon';
import chaiAsPromised from 'chai-as-promised';
import stockRouter from '../routes/stock-info.mjs';
import request from 'supertest';
import express from 'express';
import supabase from '../config/supabase.mjs';

chai.use(chaiAsPromised);
const expect = chai.expect;

const MOCK_JSON = {
  'candle' : 'stick'
};

describe('GET /stock/:symbol', () => {
  let app;
  let fetchStub;

  before(() => {
    // Set a fake API key so the route doesn't reject for missing config
    process.env.FINNHUB_API_KEY = 'test-key';
    app = express();
    app.use('/stock', stockRouter);
  });

  beforeEach(() => {
    fetchStub = sinon.stub(globalThis, 'fetch');
  });

  afterEach(() => {
    sinon.restore();
  });

  it('should return stock info for a proper symbol', async () => {
    fetchStub.resolves({
      ok: true,
      json: async () => MOCK_JSON,
    });
    const res = await request(app).get('/stock/AAPL');
    expect(res.status).to.equal(200);
    expect(res.body).to.have.property('candle', 'stick');
  });

  it('should return 400 for a symbol that is too long', async () => {
    const res = await request(app).get('/stock/TOOLONGSYMBOL');
    expect(res.status).to.equal(400);
    expect(res.body).to.have.property('Error', 'Incorrect Stock Symbol');
  });

  it('should return the upstream status when Finnhub returns an error', async () => {
    fetchStub.resolves({
      ok: false,
      status: 403,
    });
    // Use a different symbol to avoid cache hit from previous test
    const res = await request(app).get('/stock/MSFT');
    expect(res.status).to.equal(403);
    expect(res.body).to.have.property('Error');
  });

  it('should return 500 when fetch throws an error', async () => {
    fetchStub.rejects(new Error('Network failure'));
    // Use a different symbol to avoid cache hit from previous tests
    const res = await request(app).get('/stock/GOOG');
    expect(res.status).to.equal(500);
    expect(res.body).to.have.property('Error', 'Network failure');
  });

  it('POST /stock/portfolio-valuations/:userId/refresh -> updates rows and returns total valuation', async () => {
    const fromStub = sinon.stub(supabase, 'from');

    const profilesBuilder = {
      select: () => {
        const chain = {
          eq: sinon.stub().callsFake(() => chain),
          maybeSingle: async () => ({ data: { id: 'user-1' }, error: null }),
        };
        return chain;
      },
      update: () => {
        const chain = {
          eq: sinon.stub().callsFake(() => chain),
          select: sinon.stub().callsFake(() => chain),
          maybeSingle: async () => ({ data: { last_valuation: 550 }, error: null }),
        };
        return chain;
      },
    };

    const portfoliosBuilder = {
      select: () => ({
        eq: async () => ({
          data: [
            { id: 1, stock_symbol: 'AAPL', quantity: 2 },
            { id: 2, stock_symbol: 'MSFT', quantity: 1 },
          ],
          error: null,
        }),
      }),
      update: () => ({
        eq: sinon.stub().returnsThis(),
      }),
    };

    fromStub.callsFake((table) => {
      if (table === 'profiles') return profilesBuilder;
      if (table === 'portfolios') return portfoliosBuilder;
      throw new Error(`Unexpected table ${table}`);
    });

    fetchStub.callsFake(async (url) => {
      if (url.includes('AAPL')) return { ok: true, json: async () => ({ c: 200 }) };
      if (url.includes('MSFT')) return { ok: true, json: async () => ({ c: null, pc: 150 }) };
      return { ok: false, status: 404, json: async () => ({}) };
    });

    const res = await request(app).post('/stock/portfolio-valuations/user-1/refresh');

    expect(res.status).to.equal(200);
    expect(res.body).to.deep.equal({
      user_id: 'user-1',
      holdings_updated: 2,
      last_valuation: 550,
    });
  });

  it('POST /stock/portfolio-valuations/:userId/refresh -> 404 for missing user', async () => {
    const fromStub = sinon.stub(supabase, 'from');

    const profilesBuilder = {
      select: () => {
        const chain = {
          eq: sinon.stub().callsFake(() => chain),
          maybeSingle: async () => ({ data: null, error: null }),
        };
        return chain;
      },
    };

    fromStub.callsFake((table) => {
      if (table === 'profiles') return profilesBuilder;
      throw new Error(`Unexpected table ${table}`);
    });

    const res = await request(app).post('/stock/portfolio-valuations/user-404/refresh');

    expect(res.status).to.equal(404);
    expect(res.body).to.deep.equal({ Error: 'User not found' });
  });
});
