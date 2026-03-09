import * as chai from 'chai';
import sinon from 'sinon';
import chaiAsPromised from 'chai-as-promised';
import stockRouter from '../routes/stock-info.mjs';
import request from 'supertest';
import express from 'express';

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

});
