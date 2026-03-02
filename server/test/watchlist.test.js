import * as chai from 'chai';
import sinon from 'sinon';
import request from 'supertest';
import express from 'express';

import watchlistRouter from '../routes/watchlist.mjs';
import supabase from '../config/supabase.mjs';

const expect = chai.expect;

describe('Watchlist routes', () => {
  let app;

  before(() => {
    app = express();
    app.use(express.json());
    app.use('/watchlist', watchlistRouter);
  });

  afterEach(() => {
    sinon.restore();
  });

  it('returns 401 when Authorization header is missing', async () => {
    const fromStub = sinon.stub(supabase, 'from');
    const res = await request(app).get('/watchlist');

    expect(res.status).to.equal(401);
    expect(res.body).to.deep.equal({ error: 'Missing or invalid Authorization header' });
    expect(fromStub.called).to.equal(false);
  });

  it('returns 401 when auth token is invalid', async () => {
    sinon.stub(supabase.auth, 'getUser').resolves({ data: { user: null }, error: new Error('bad token') });
    const fromStub = sinon.stub(supabase, 'from');

    const res = await request(app)
      .get('/watchlist')
      .set('Authorization', 'Bearer invalid-token');

    expect(res.status).to.equal(401);
    expect(res.body).to.deep.equal({ error: 'Invalid auth token' });
    expect(fromStub.called).to.equal(false);
  });

  it('GET /watchlist returns the authenticated user watchlist', async () => {
    sinon.stub(supabase.auth, 'getUser').resolves({ data: { user: { id: 'user-1' } }, error: null });

    const orderStub = sinon.stub().resolves({
      data: [
        { symbol: 'NVDA', created_at: '2026-02-28T12:00:00.000Z' },
        { symbol: 'AAPL', created_at: '2026-02-27T12:00:00.000Z' }
      ],
      error: null
    });

    sinon.stub(supabase, 'from').withArgs('watchlist').returns({
      select: sinon.stub().withArgs('symbol, created_at').returns({
        eq: sinon.stub().withArgs('user_id', 'user-1').returns({
          order: orderStub
        })
      })
    });

    const res = await request(app)
      .get('/watchlist')
      .set('Authorization', 'Bearer test-token');

    expect(res.status).to.equal(200);
    expect(res.body).to.deep.equal({
      watchlist: [
        { symbol: 'NVDA', created_at: '2026-02-28T12:00:00.000Z' },
        { symbol: 'AAPL', created_at: '2026-02-27T12:00:00.000Z' }
      ]
    });
    expect(orderStub.calledOnceWith('created_at', { ascending: false })).to.equal(true);
  });

  it('POST /watchlist/:symbol validates symbol format', async () => {
    sinon.stub(supabase.auth, 'getUser').resolves({ data: { user: { id: 'user-1' } }, error: null });
    const fromStub = sinon.stub(supabase, 'from');

    const res = await request(app)
      .post('/watchlist/%20%20')
      .set('Authorization', 'Bearer test-token');

    expect(res.status).to.equal(400);
    expect(res.body).to.deep.equal({ error: 'Invalid stock symbol' });
    expect(fromStub.called).to.equal(false);
  });

  it('POST /watchlist/:symbol upserts normalized symbol for authenticated user', async () => {
    sinon.stub(supabase.auth, 'getUser').resolves({ data: { user: { id: 'user-1' } }, error: null });

    const upsertStub = sinon.stub().callsFake((payload, options) => {
      expect(payload).to.deep.equal({ user_id: 'user-1', symbol: 'AAPL' });
      expect(options).to.deep.equal({ onConflict: 'user_id,symbol', ignoreDuplicates: false });
      return {
        select: sinon.stub().withArgs('id, user_id, symbol, created_at').returns({
          single: sinon.stub().resolves({
            data: {
              id: 1,
              user_id: 'user-1',
              symbol: 'AAPL',
              created_at: '2026-02-28T12:00:00.000Z'
            },
            error: null
          })
        })
      };
    });

    sinon.stub(supabase, 'from').withArgs('watchlist').returns({
      upsert: upsertStub
    });

    const res = await request(app)
      .post('/watchlist/aapl')
      .set('Authorization', 'Bearer test-token');

    expect(res.status).to.equal(201);
    expect(res.body).to.deep.equal({
      watchlistItem: {
        id: 1,
        user_id: 'user-1',
        symbol: 'AAPL',
        created_at: '2026-02-28T12:00:00.000Z'
      }
    });
  });

  it('DELETE /watchlist/:symbol removes symbol from authenticated user watchlist', async () => {
    sinon.stub(supabase.auth, 'getUser').resolves({ data: { user: { id: 'user-1' } }, error: null });

    const maybeSingleStub = sinon.stub().resolves({
      data: { symbol: 'AAPL' },
      error: null
    });

    const selectStub = sinon.stub().withArgs('symbol').returns({
      maybeSingle: maybeSingleStub
    });

    const eqSymbolStub = sinon.stub().withArgs('symbol', 'AAPL').returns({
      select: selectStub
    });

    const eqUserStub = sinon.stub().withArgs('user_id', 'user-1').returns({
      eq: eqSymbolStub
    });

    sinon.stub(supabase, 'from').withArgs('watchlist').returns({
      delete: sinon.stub().returns({
        eq: eqUserStub
      })
    });

    const res = await request(app)
      .delete('/watchlist/aapl')
      .set('Authorization', 'Bearer test-token');

    expect(res.status).to.equal(200);
    expect(res.body).to.deep.equal({ message: 'Removed from watchlist', symbol: 'AAPL' });
  });

  it('DELETE /watchlist/:symbol returns 404 when symbol is not bookmarked', async () => {
    sinon.stub(supabase.auth, 'getUser').resolves({ data: { user: { id: 'user-1' } }, error: null });

    const maybeSingleStub = sinon.stub().resolves({
      data: null,
      error: null
    });

    sinon.stub(supabase, 'from').withArgs('watchlist').returns({
      delete: sinon.stub().returns({
        eq: sinon.stub().withArgs('user_id', 'user-1').returns({
          eq: sinon.stub().withArgs('symbol', 'MSFT').returns({
            select: sinon.stub().withArgs('symbol').returns({
              maybeSingle: maybeSingleStub
            })
          })
        })
      })
    });

    const res = await request(app)
      .delete('/watchlist/MSFT')
      .set('Authorization', 'Bearer test-token');

    expect(res.status).to.equal(404);
    expect(res.body).to.deep.equal({ error: 'Symbol is not in watchlist' });
  });
});
