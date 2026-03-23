import * as chai from 'chai';
import sinon from 'sinon';
import request from 'supertest';
import express from 'express';

import supabase from '../config/supabase.mjs';
import {
  createAiChatRouter,
  getPortfolioContextSummary,
  getTradeHistoryContextSummary
} from '../routes/ai-chat.mjs';

const expect = chai.expect;

describe('AI chat routes', () => {
  afterEach(() => {
    sinon.restore();
  });

  function makeApp(options = {}) {
    const app = express();
    app.use(express.json());
    app.use('/ai', createAiChatRouter({
      getPortfolioContext: async () => 'Holdings: AAPL (10 shares). Cash balance: $5,000.',
      getTradeContext: async () => '',
      ...options
    }));
    return app;
  }

  it('returns 401 when Authorization header is missing', async () => {
    const app = makeApp({
      geminiService: { chat: sinon.stub().resolves({ reply: 'hello' }) }
    });

    const res = await request(app).post('/ai/chat').send({ message: 'Hi mentor' });

    expect(res.status).to.equal(401);
    expect(res.body).to.deep.equal({ error: 'Missing or invalid Authorization header' });
  });

  it('returns 200 with reply + disclaimer for authenticated requests', async () => {
    sinon.stub(supabase.auth, 'getUser').resolves({
      data: { user: { id: 'user-1' } },
      error: null
    });

    const chatStub = sinon.stub().resolves({
      reply: 'Diversification reduces concentration risk.',
      model: 'gemini-2.0-flash',
      provider: 'google-gemini'
    });

    const app = makeApp({ geminiService: { chat: chatStub } });

    const res = await request(app)
      .post('/ai/chat')
      .set('Authorization', 'Bearer token-1')
      .send({
        message: 'What is diversification?',
        conversationHistory: [
          { role: 'user', content: 'Teach me portfolio basics.' }
        ]
      });

    expect(res.status).to.equal(200);
    expect(res.body).to.deep.equal({
      reply: 'Diversification reduces concentration risk.',
      disclaimer: 'This is for educational purposes only. Not financial advice.',
      meta: {
        model: 'gemini-2.0-flash',
        provider: 'google-gemini'
      }
    });
    expect(chatStub.calledOnce).to.equal(true);
    expect(chatStub.firstCall.args[0].conversationHistory[0]).to.deep.equal({
      role: 'user',
      content: 'Server user context: Holdings: AAPL (10 shares). Cash balance: $5,000.'
    });
  });

  it('returns 400 when message is empty', async () => {
    sinon.stub(supabase.auth, 'getUser').resolves({
      data: { user: { id: 'user-1' } },
      error: null
    });

    const app = makeApp({
      geminiService: { chat: sinon.stub().resolves({ reply: 'unused' }) }
    });

    const res = await request(app)
      .post('/ai/chat')
      .set('Authorization', 'Bearer token-1')
      .send({ message: '   ', conversationHistory: [] });

    expect(res.status).to.equal(400);
    expect(res.body).to.deep.equal({ error: 'A non-empty message is required.' });
  });

  it('returns 429 when user exceeds 5 messages per minute', async () => {
    sinon.stub(supabase.auth, 'getUser').resolves({
      data: { user: { id: 'user-1' } },
      error: null
    });

    const nowStub = sinon.stub();
    // Keep requests inside a single minute window to trigger the limiter.
    nowStub.onCall(0).returns(1_000);
    nowStub.onCall(1).returns(2_000);
    nowStub.onCall(2).returns(3_000);
    nowStub.onCall(3).returns(4_000);
    nowStub.onCall(4).returns(5_000);
    nowStub.onCall(5).returns(6_000);

    const app = makeApp({
      geminiService: { chat: sinon.stub().resolves({ reply: 'ok' }) },
      getNow: nowStub
    });

    for (let index = 0; index < 5; index += 1) {
      const okRes = await request(app)
        .post('/ai/chat')
        .set('Authorization', 'Bearer token-1')
        .send({ message: `Message ${index + 1}`, conversationHistory: [] });
      expect(okRes.status).to.equal(200);
    }

    const blockedRes = await request(app)
      .post('/ai/chat')
      .set('Authorization', 'Bearer token-1')
      .send({ message: 'Message 6', conversationHistory: [] });

    expect(blockedRes.status).to.equal(429);
    expect(blockedRes.body.error).to.equal('You are sending messages too fast. Please wait a moment.');
    expect(blockedRes.body.retryAfterSeconds).to.be.a('number');
  });

  it('returns 500 when Gemini service throws an unexpected error', async () => {
    sinon.stub(supabase.auth, 'getUser').resolves({
      data: { user: { id: 'user-1' } },
      error: null
    });

    const app = makeApp({
      geminiService: {
        chat: sinon.stub().rejects(new Error('upstream failed'))
      }
    });

    const res = await request(app)
      .post('/ai/chat')
      .set('Authorization', 'Bearer token-1')
      .send({ message: 'Hello', conversationHistory: [] });

    expect(res.status).to.equal(500);
    expect(res.body).to.deep.equal({
      error: 'Failed to generate mentor response.'
    });
  });

  it('falls back to default no-portfolio context when context loader fails', async () => {
    sinon.stub(supabase.auth, 'getUser').resolves({
      data: { user: { id: 'user-1' } },
      error: null
    });

    const chatStub = sinon.stub().resolves({
      reply: 'Start with paper trades and position sizing basics.',
      model: 'gemini-2.0-flash',
      provider: 'google-gemini'
    });

    const app = makeApp({
      geminiService: { chat: chatStub },
      getPortfolioContext: async () => {
        throw new Error('profile query failed');
      }
    });

    const res = await request(app)
      .post('/ai/chat')
      .set('Authorization', 'Bearer token-1')
      .send({ message: 'Help me get started', conversationHistory: [] });

    expect(res.status).to.equal(200);
    expect(chatStub.firstCall.args[0].conversationHistory[0]).to.deep.equal({
      role: 'user',
      content: 'Server user context: User has no holdings yet. Encourage starting with sandbox practice.'
    });
  });

  it('adds optional trade history context when persisted trades are available', async () => {
    sinon.stub(supabase.auth, 'getUser').resolves({
      data: { user: { id: 'user-1' } },
      error: null
    });

    const chatStub = sinon.stub().resolves({
      reply: 'Looks like you are actively practicing entries and exits.',
      model: 'gemini-2.0-flash',
      provider: 'google-gemini'
    });

    const app = makeApp({
      geminiService: { chat: chatStub },
      getTradeContext: async () => 'Recent persisted trades: Bought 5 AAPL @ $150 (2026-03-12).'
    });

    const res = await request(app)
      .post('/ai/chat')
      .set('Authorization', 'Bearer token-1')
      .send({ message: 'Review my trading behavior', conversationHistory: [] });

    expect(res.status).to.equal(200);
    expect(chatStub.firstCall.args[0].conversationHistory[0]).to.deep.equal({
      role: 'user',
      content: 'Server user context: Holdings: AAPL (10 shares). Cash balance: $5,000. Recent persisted trades: Bought 5 AAPL @ $150 (2026-03-12).'
    });
  });

  it('uses JWT-scoped Supabase client for context queries', async () => {
    sinon.stub(supabase.auth, 'getUser').resolves({
      data: { user: { id: 'user-1' } },
      error: null
    });

    const authScopedClient = { from: sinon.stub() };
    const getAuthenticatedClient = sinon.stub().withArgs('token-1').returns(authScopedClient);
    const getPortfolioContext = sinon.stub().resolves('Holdings: NVDA (4 shares).');
    const getTradeContext = sinon.stub().resolves('Recent persisted trades: Bought 4 NVDA @ $900 (2026-03-20).');
    const chatStub = sinon.stub().resolves({
      reply: 'Nice progress.',
      model: 'gemini-2.0-flash',
      provider: 'google-gemini'
    });

    const app = makeApp({
      geminiService: { chat: chatStub },
      getAuthenticatedClient,
      getPortfolioContext,
      getTradeContext
    });

    const res = await request(app)
      .post('/ai/chat')
      .set('Authorization', 'Bearer token-1')
      .send({ message: 'Analyze my portfolio', conversationHistory: [] });

    expect(res.status).to.equal(200);
    expect(getAuthenticatedClient.calledOnce).to.equal(true);
    expect(getPortfolioContext.calledOnceWithExactly('user-1', { supabaseClient: authScopedClient })).to.equal(true);
    expect(getTradeContext.calledOnceWithExactly('user-1', { supabaseClient: authScopedClient })).to.equal(true);
  });

  it('getPortfolioContextSummary -> returns compact holdings + cash + valuation summary', async () => {
    const fromStub = sinon.stub();

    fromStub.onFirstCall().returns({
      select: sinon.stub().withArgs('balance, last_valuation').returns({
        eq: sinon.stub().withArgs('id', 'user-1').returns({
          maybeSingle: sinon.stub().resolves({
            data: { balance: 45210.12, last_valuation: 51200.45 },
            error: null
          })
        })
      })
    });

    fromStub.onSecondCall().returns({
      select: sinon.stub().withArgs('stock_symbol, quantity').returns({
        eq: sinon.stub().withArgs('user_id', 'user-1').returns({
          gt: sinon.stub().withArgs('quantity', 0).returns({
            order: sinon.stub().withArgs('quantity', { ascending: false }).resolves({
              data: [
                { stock_symbol: 'AAPL', quantity: 12 },
                { stock_symbol: 'MSFT', quantity: 5 }
              ],
              error: null
            })
          })
        })
      })
    });

    const summary = await getPortfolioContextSummary('user-1', {
      supabaseClient: { from: fromStub }
    });

    expect(summary).to.equal(
      'Holdings: AAPL (12 shares), MSFT (5 shares). Cash balance: $45,210. Last portfolio valuation: $51,200.'
    );
  });

  it('getPortfolioContextSummary -> handles empty holdings gracefully', async () => {
    const fromStub = sinon.stub();

    fromStub.onFirstCall().returns({
      select: sinon.stub().returns({
        eq: sinon.stub().returns({
          maybeSingle: sinon.stub().resolves({
            data: { balance: 1000, last_valuation: 1000 },
            error: null
          })
        })
      })
    });

    fromStub.onSecondCall().returns({
      select: sinon.stub().returns({
        eq: sinon.stub().returns({
          gt: sinon.stub().returns({
            order: sinon.stub().resolves({
              data: [],
              error: null
            })
          })
        })
      })
    });

    const summary = await getPortfolioContextSummary('user-1', {
      supabaseClient: { from: fromStub }
    });

    expect(summary).to.equal('User has no holdings yet. Encourage starting with sandbox practice.');
  });

  it('getTradeHistoryContextSummary -> returns compact recent trade summary', async () => {
    const fromStub = sinon.stub();

    fromStub.onFirstCall().returns({
      select: sinon.stub().withArgs('stock_symbol, quantity, price, transaction_type, created_at').returns({
        eq: sinon.stub().withArgs('user_id', 'user-1').returns({
          order: sinon.stub().withArgs('created_at', { ascending: false }).returns({
            limit: sinon.stub().withArgs(10).resolves({
              data: [
                {
                  stock_symbol: 'AAPL',
                  quantity: 3,
                  price: 151.2,
                  transaction_type: 'buy',
                  created_at: '2026-03-12T10:00:00.000Z'
                },
                {
                  stock_symbol: 'MSFT',
                  quantity: 1,
                  price: 320.01,
                  transaction_type: 'sell',
                  created_at: '2026-03-11T10:00:00.000Z'
                }
              ],
              error: null
            })
          })
        })
      })
    });

    const summary = await getTradeHistoryContextSummary('user-1', {
      supabaseClient: { from: fromStub }
    });

    expect(summary).to.equal(
      'Recent persisted trades: Bought 3 AAPL @ $151 (2026-03-12); Sold 1 MSFT @ $320 (2026-03-11).'
    );
  });

  it('getTradeHistoryContextSummary -> returns empty string without persisted transactions', async () => {
    const fromStub = sinon.stub();

    fromStub.onFirstCall().returns({
      select: sinon.stub().returns({
        eq: sinon.stub().returns({
          order: sinon.stub().returns({
            limit: sinon.stub().resolves({
              data: [],
              error: null
            })
          })
        })
      })
    });

    const summary = await getTradeHistoryContextSummary('user-1', {
      supabaseClient: { from: fromStub }
    });

    expect(summary).to.equal('');
  });
});
