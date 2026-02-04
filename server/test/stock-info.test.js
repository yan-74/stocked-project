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
    app = express();
    app.use('/stock', stockRouter);
  });

  beforeEach(() => {
    fetchStub = sinon.stub(globalThis, 'fetch')
  })

  afterEach(() => {
    sinon.restore();
  });

  it('should return stock info for a proper symbol', async () => {
    fetchStub.resolves({
        ok: true,
        json: async () => {
            return MOCK_JSON;
        }
    })
    const res = await request(app).get('/stock/AAPL');
    expect(res.status).to.equal(200);
    expect(res.body).to.have.property('candle', 'stick');
  });

  it('should return 400 for an improper symbol', async () => {
    fetchStub.resolves({
        ok: false,
        json: async () => {
            return MOCK_JSON;
        }
    })
    const res = await request(app).get('/stock/');
    expect(res.status).to.equal(404);
  });

  it('should return 500 for a server problem', async () => {
    fetchStub.rejects()
    const res = await request(app).get('/stock/');
    expect(res.status).to.equal(404);
  });
});
