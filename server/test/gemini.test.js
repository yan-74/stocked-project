import * as chai from 'chai';
import sinon from 'sinon';

import {
  createGeminiService,
  GeminiServiceError,
  testGeminiConnection
} from '../services/gemini.mjs';
import { TRADING_MENTOR_SYSTEM_PROMPT } from '../config/trading-mentor-prompt.mjs';

const expect = chai.expect;

function buildMockModel({ replyText = 'Hello from Gemini', usage = null, finishReason = 'STOP' } = {}) {
  return {
    startChat: sinon.stub().callsFake(({ history }) => ({
      // sendMessage is mocked to avoid live Gemini calls in unit tests.
      sendMessage: async (message) => ({
        response: {
          text: () => `${replyText} (${message})`,
          usageMetadata: usage,
          candidates: [{ finishReason }],
          _historyEcho: history
        }
      })
    }))
  };
}

describe('gemini service', () => {
  afterEach(() => {
    sinon.restore();
  });

  it('chat -> returns an extensible structured payload', async () => {
    const mockModel = buildMockModel({
      usage: { promptTokenCount: 12, candidatesTokenCount: 6 }
    });
    const service = createGeminiService({
      apiKey: 'test-key',
      model: mockModel
    });

    const result = await service.chat({
      message: 'How does diversification work?',
      conversationHistory: [
        { role: 'user', content: 'Teach me risk management basics.' },
        { role: 'model', content: 'Start with position sizing and stop-loss planning.' }
      ]
    });

    expect(result.reply).to.contain('How does diversification work?');
    expect(result.model).to.equal('gemini-2.0-flash');
    expect(result.provider).to.equal('google-gemini');
    expect(result.usage).to.deep.equal({
      promptTokenCount: 12,
      candidatesTokenCount: 6
    });
    expect(result.finishReason).to.equal('STOP');
    expect(mockModel.startChat.calledOnce).to.equal(true);
  });

  it('chat -> rejects empty input with validation error', async () => {
    const service = createGeminiService({
      apiKey: 'test-key',
      model: buildMockModel()
    });

    try {
      await service.chat({ message: '   ' });
      throw new Error('Expected validation error');
    } catch (error) {
      expect(error).to.be.instanceOf(GeminiServiceError);
      expect(error.message).to.equal('A non-empty message is required.');
      expect(error.code).to.equal('GEMINI_VALIDATION_ERROR');
      expect(error.httpStatus).to.equal(400);
    }
  });

  it('createGeminiService -> throws config error without api key', () => {
    expect(() => createGeminiService({ apiKey: '' })).to.throw(GeminiServiceError);

    try {
      createGeminiService({ apiKey: '' });
    } catch (error) {
      expect(error.code).to.equal('GEMINI_CONFIG_ERROR');
      expect(error.httpStatus).to.equal(500);
    }
  });

  it('createGeminiService -> configures Gemini model with Stocky system prompt', () => {
    const getGenerativeModelStub = sinon.stub().returns(buildMockModel());
    const genAiFactory = sinon.stub().returns({
      getGenerativeModel: getGenerativeModelStub
    });

    createGeminiService({
      apiKey: 'test-key',
      genAiFactory
    });

    expect(genAiFactory.calledOnceWith('test-key')).to.equal(true);
    expect(getGenerativeModelStub.calledOnce).to.equal(true);
    expect(getGenerativeModelStub.firstCall.args[0]).to.deep.equal({
      model: 'gemini-2.0-flash',
      systemInstruction: TRADING_MENTOR_SYSTEM_PROMPT
    });
  });

  it('trading mentor prompt -> includes Stocky persona and advice guardrails', () => {
    expect(TRADING_MENTOR_SYSTEM_PROMPT).to.include('You are Stocky');
    expect(TRADING_MENTOR_SYSTEM_PROMPT).to.include('Never provide specific buy/sell instructions');
    expect(TRADING_MENTOR_SYSTEM_PROMPT).to.include('educational-only disclaimer');
  });

  it('chat -> maps rate limit failures to 429 error metadata', async () => {
    const service = createGeminiService({
      apiKey: 'test-key',
      model: {
        startChat: () => ({
          sendMessage: async () => {
            throw new Error('429 quota exceeded');
          }
        })
      }
    });

    try {
      await service.chat({ message: 'test' });
      throw new Error('Expected chat to throw');
    } catch (error) {
      expect(error).to.be.instanceOf(GeminiServiceError);
      expect(error.code).to.equal('GEMINI_RATE_LIMIT');
      expect(error.httpStatus).to.equal(429);
    }
  });

  it('testGeminiConnection -> delegates to service chat', async () => {
    const chatStub = sinon.stub().resolves({
      reply: 'Connection verified',
      model: 'gemini-2.0-flash',
      provider: 'google-gemini',
      usage: null,
      finishReason: 'STOP'
    });

    const result = await testGeminiConnection({
      service: { chat: chatStub }
    });

    expect(chatStub.calledOnce).to.equal(true);
    expect(result.reply).to.equal('Connection verified');
  });
});
