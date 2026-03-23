import * as chai from 'chai';
import sinon from 'sinon';

import { cache60 } from '../middleware/cache-60.mjs';
import { getLiveQuotePrice } from '../services/quote-price.mjs';

const expect = chai.expect;

function makeQuoteResponse(payload, status = 200) {
  return new Response(JSON.stringify(payload), {
    status,
    headers: { 'content-type': 'application/json' },
  });
}

describe('quote-price service', () => {
  before(() => {
    process.env.SUPABASE_URL ||= 'https://example.supabase.co';
    process.env.SUPABASE_ANON_KEY ||= 'test-anon-key';
  });

  beforeEach(() => {
    cache60.flushAll();
    process.env.FINNHUB_API_KEY = 'test-finnhub-key';
  });

  afterEach(() => {
    sinon.restore();
    cache60.flushAll();
  });

  it('returns cached numeric price without fetching', async () => {
    cache60.set('quote-price:AAPL', 123.45);
    const fetchStub = sinon.stub(globalThis, 'fetch');

    const price = await getLiveQuotePrice('aapl');

    expect(price).to.equal(123.45);
    expect(fetchStub.called).to.equal(false);
  });

  it('warns on non-numeric cache value then fetches fresh quote', async () => {
    cache60.set('quote-price:AAPL', 'bad-cache');
    const warnStub = sinon.stub(console, 'warn');
    sinon.stub(globalThis, 'fetch').resolves(makeQuoteResponse({ c: 99.5 }));

    const price = await getLiveQuotePrice('AAPL');

    expect(price).to.equal(99.5);
    expect(warnStub.calledOnce).to.equal(true);
    expect(String(warnStub.firstCall.args[0])).to.include('cache non-numeric symbol=AAPL type=string');
  });

  it('throws when FINNHUB_API_KEY is missing', async () => {
    delete process.env.FINNHUB_API_KEY;
    const fetchStub = sinon.stub(globalThis, 'fetch');

    try {
      await getLiveQuotePrice('AAPL');
      expect.fail('Expected getLiveQuotePrice to throw');
    } catch (error) {
      expect(error.message).to.equal('FINNHUB_API_KEY is not configured');
    }

    expect(fetchStub.called).to.equal(false);
  });

  it('throws when Finnhub returns a non-ok status', async () => {
    sinon.stub(globalThis, 'fetch').resolves(makeQuoteResponse({ c: 0 }, 429));

    try {
      await getLiveQuotePrice('AAPL');
      expect.fail('Expected getLiveQuotePrice to throw');
    } catch (error) {
      expect(error.message).to.equal('Finnhub API returned status 429');
    }
  });

  it('uses previous close as fallback when current price is invalid', async () => {
    sinon.stub(globalThis, 'fetch').resolves(makeQuoteResponse({ c: null, pc: 88.2 }));

    const price = await getLiveQuotePrice('AAPL');

    expect(price).to.equal(88.2);
    expect(cache60.get('quote-price:AAPL')).to.equal(88.2);
  });

  it('throws when neither current nor fallback price is positive', async () => {
    sinon.stub(globalThis, 'fetch').resolves(makeQuoteResponse({ c: 0, pc: -1 }));

    try {
      await getLiveQuotePrice('AAPL');
      expect.fail('Expected getLiveQuotePrice to throw');
    } catch (error) {
      expect(error.message).to.equal('Invalid stock price for AAPL');
    }
  });

  it('dedupes concurrent in-flight requests for the same symbol', async () => {
    let resolveFetch;
    const fetchStub = sinon.stub(globalThis, 'fetch').callsFake(() => new Promise((resolve) => {
      resolveFetch = resolve;
    }));

    const pendingA = getLiveQuotePrice('msft');
    const pendingB = getLiveQuotePrice('MSFT');

    expect(fetchStub.calledOnce).to.equal(true);

    resolveFetch(makeQuoteResponse({ c: 150 }));

    const [priceA, priceB] = await Promise.all([pendingA, pendingB]);

    expect(priceA).to.equal(150);
    expect(priceB).to.equal(150);

    const cachedPrice = await getLiveQuotePrice('msft');
    expect(cachedPrice).to.equal(150);
    expect(fetchStub.calledOnce).to.equal(true);
  });

  it('clears in-flight request after failure so a later retry can succeed', async () => {
    const fetchStub = sinon.stub(globalThis, 'fetch');
    fetchStub.onFirstCall().rejects(new Error('network down'));
    fetchStub.onSecondCall().resolves(makeQuoteResponse({ c: 77 }));

    try {
      await getLiveQuotePrice('NVDA');
      expect.fail('Expected first call to throw');
    } catch (error) {
      expect(error.message).to.equal('network down');
    }

    const retryPrice = await getLiveQuotePrice('NVDA');
    expect(retryPrice).to.equal(77);
    expect(fetchStub.callCount).to.equal(2);
  });
});
