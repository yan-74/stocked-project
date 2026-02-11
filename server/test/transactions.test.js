import * as chai from 'chai';
import sinon from 'sinon';
import request from 'supertest';
import express from 'express';
import transactionsRouter from '../routes/transactions.mjs';

const expect = chai.expect;

describe('Transactions API', () => {
  let app;
  let supabaseStub;

  before(() => {
    app = express();
    app.use(express.json());
    app.use('/transactions', transactionsRouter);
  });

  beforeEach(() => {
    // Stub supabase methods globally
    supabaseStub = sinon.stub();
  });

  afterEach(() => {
    sinon.restore();
  });

  it('should return 404 for invalid buy parameters', async () => {
    const res = await request(app)
      .get('/transactions/buy/INVALID')
      .send({ quant: 0, price: 100, id: 'user-id' });
    expect(res.status).to.equal(404);
    expect(res.body.Error).to.equal('Error in Parameters');
  });

  it('should return 404 for invalid sell parameters', async () => {
    const res = await request(app)
      .get('/transactions/sell/INVALID/0')
      .send({ quant: 0, price: 100, id: 'user-id' });
    expect(res.status).to.equal(404);
    expect(res.body.Error).to.equal('Error in Parameters');
  });

  it('should return 500 for server errors on buy', async () => {
    // Simulate error by throwing in handler
    sinon.stub(global, 'supabase').throws(new Error('Supabase error'));
    const res = await request(app)
      .get('/transactions/buy/AAPL')
      .send({ quant: 10, price: 100, id: 'user-id' });
    expect(res.status).to.equal(500);
    expect(res.body.Error).to.include('Supabase error');
    sinon.restore();
  });

  it('should return 500 for server errors on sell', async () => {
    sinon.stub(global, 'supabase').throws(new Error('Supabase error'));
    const res = await request(app)
      .get('/transactions/sell/AAPL/10')
      .send({ quant: 10, price: 100, id: 'user-id' });
    expect(res.status).to.equal(500);
    expect(res.body.Error).to.include('Supabase error');
    sinon.restore();
  });
});