import * as chai from 'chai';
import sinon from 'sinon';
import request from 'supertest';
import express from 'express';

import supabase from '../config/supabase.mjs';
import { createAiChatRouter } from '../routes/ai-chat.mjs';

const expect = chai.expect;

describe('AI chat routes', () => {
  afterEach(() => {
    sinon.restore();
  });

  function makeApp(options = {}) {
    const app = express();
    app.use(express.json());
    app.use('/ai', createAiChatRouter(options));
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
});
