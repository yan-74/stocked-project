import * as chai from 'chai';
import sinon from 'sinon';
import request from 'supertest';
import express from 'express';

import stocksRouter from '../routes/stocks.mjs';
import { __resetStocksCacheForTests } from '../services/stocks-cache.mjs';

const expect = chai.expect;

const SYMBOL_SETS = [
  ['AAPL', 'MSFT', 'NVDA', 'GOOGL', 'SPY'],
  ['TSLA', 'AMZN', 'META', 'QQQ', 'DIA'],
  ['ORCL', 'ADBE', 'CRM', 'INTC', 'IBM'],
  ['BABA', 'SHOP', 'UBER', 'SQ', 'PYPL'],
  ['SONY', 'SAP', 'NFLX', 'CSCO', 'AMD'],
  ['BAC', 'JPM', 'WFC', 'GS', 'C']
];

function quoteForSymbol(symbol) {
  return {
    c: symbol.length * 10,
    d: 1.5,
    dp: 0.9,
    h: 200,
    l: 180,
    o: 190,
    pc: 188,
    t: 1700000000
  };
}

function extractSymbol(url) {
  const parsedUrl = new URL(url);
  const symbol = parsedUrl.searchParams.get('symbol');
  return symbol ? symbol.toUpperCase() : null;
}

describe('Stocks Batch API', () => {
  let app;
  let fetchStub;
  let symbolSetIndex = 0;

  before(() => {
    app = express();
    app.use('/stocks', stocksRouter);
  });

  beforeEach(() => {
    __resetStocksCacheForTests();
    const symbols = SYMBOL_SETS[symbolSetIndex % SYMBOL_SETS.length];
    symbolSetIndex += 1;

    process.env.FINNHUB_API_KEY = 'test-key';
    process.env.EDUCATIONAL_STOCK_SYMBOLS = symbols.join(',');

    fetchStub = sinon.stub(globalThis, 'fetch').callsFake(async (url) => {
      const symbol = extractSymbol(url);
      return {
        ok: true,
        status: 200,
        json: async () => quoteForSymbol(symbol)
      };
    });
  });

  afterEach(() => {
    sinon.restore();
  });

  it('GET /stocks/quotes -> returns quotes map with cache metadata', async () => {
    const res = await request(app).get('/stocks/quotes');

    expect(res.status).to.equal(200);
    expect(res.body).to.have.property('symbols').that.is.an('array').with.length(5);
    expect(res.body).to.have.property('quotes').that.is.an('object');
    expect(res.body).to.have.property('history').that.is.an('object');
    expect(res.body).to.have.property('isStale', false);
    expect(res.body).to.have.property('cachedAt').that.is.a('number');
    expect(res.body).to.have.property('expiresAt').that.is.a('number');
    expect(res.body.expiresAt).to.be.greaterThan(res.body.cachedAt);

    for (const symbol of res.body.symbols) {
      expect(res.body.quotes).to.have.property(symbol);
      expect(res.body.quotes[symbol]).to.include.all.keys('c', 'd', 'dp', 'h', 'l', 'o', 'pc', 't');
    }
  });

  it('GET /stocks/quotes -> respects partial custom symbol config and fills to top 5', async () => {
    process.env.EDUCATIONAL_STOCK_SYMBOLS = 'TSLA,AMZN';

    const res = await request(app).get('/stocks/quotes');

    expect(res.status).to.equal(200);
    expect(res.body.symbols).to.have.length(5);
    expect(res.body.symbols[0]).to.equal('TSLA');
    expect(res.body.symbols[1]).to.equal('AMZN');
    expect(res.body.symbols).to.include('SPY');
    expect(res.body.symbols).to.include('AAPL');
    expect(res.body.symbols).to.include('MSFT');
  });

  it('GET /stocks/quotes -> uses cache on repeated calls within ttl', async () => {
    const first = await request(app).get('/stocks/quotes');
    const second = await request(app).get('/stocks/quotes');

    expect(first.status).to.equal(200);
    expect(second.status).to.equal(200);
    expect(fetchStub.callCount).to.equal(5);
    expect(second.body.cachedAt).to.equal(first.body.cachedAt);
    expect(second.body.expiresAt).to.equal(first.body.expiresAt);
  });

  it('GET /stocks/quotes -> returns partial data when one symbol fetch fails', async () => {
    fetchStub.callsFake(async (url) => {
      const symbol = extractSymbol(url);
      if (symbol === 'NVDA') {
        return { ok: false, status: 429, json: async () => ({}) };
      }

      return {
        ok: true,
        status: 200,
        json: async () => quoteForSymbol(symbol)
      };
    });

    // Keep a set where NVDA is included so partial failure is deterministic.
    process.env.EDUCATIONAL_STOCK_SYMBOLS = 'AAPL,NVDA,MSFT,GOOGL,SPY';

    const res = await request(app).get('/stocks/quotes');

    expect(res.status).to.equal(200);
    expect(res.body.isStale).to.equal(false);
    expect(res.body.quotes.NVDA).to.have.property('error', true);
    expect(res.body.quotes.NVDA).to.have.property('message');
    expect(res.body.quotes.AAPL).to.have.property('c');
  });

  it('GET /stocks/quotes -> reuses stale cached symbol when refresh has partial failure', async () => {
    process.env.EDUCATIONAL_STOCK_SYMBOLS = 'AAPL,NVDA,MSFT,GOOGL,SPY';

    const warm = await request(app).get('/stocks/quotes');
    expect(warm.status).to.equal(200);
    expect(warm.body.isStale).to.equal(false);
    const warmNvdaPrice = warm.body.quotes.NVDA.c;

    process.env.EDUCATIONAL_STOCK_SYMBOLS = 'NVDA,AAPL,MSFT,GOOGL,SPY';
    fetchStub.callsFake(async (url) => {
      const symbol = extractSymbol(url);
      if (symbol === 'NVDA') {
        return { ok: false, status: 429, json: async () => ({}) };
      }

      return {
        ok: true,
        status: 200,
        json: async () => quoteForSymbol(symbol)
      };
    });

    const res = await request(app).get('/stocks/quotes');
    expect(res.status).to.equal(200);
    expect(res.body.isStale).to.equal(true);
    expect(res.body.quotes.NVDA).to.not.have.property('error');
    expect(res.body.quotes.NVDA.c).to.equal(warmNvdaPrice);
  });

  it('GET /stocks/quotes -> returns 500 when all symbol fetches fail', async () => {
    fetchStub.resolves({
      ok: false,
      status: 503,
      json: async () => ({})
    });

    const res = await request(app).get('/stocks/quotes');

    expect(res.status).to.equal(500);
    expect(res.body).to.have.property('Error', 'Failed to fetch stock quotes for all tracked symbols');
  });

  it('GET /stocks/quotes -> returns stale cache when all refresh fetches fail after warm cache', async () => {
    process.env.EDUCATIONAL_STOCK_SYMBOLS = 'AAPL,NVDA,MSFT,GOOGL,SPY';
    const warm = await request(app).get('/stocks/quotes');
    expect(warm.status).to.equal(200);
    const warmCachedAt = warm.body.cachedAt;
    const warmAaplPrice = warm.body.quotes.AAPL.c;

    process.env.EDUCATIONAL_STOCK_SYMBOLS = 'NVDA,AAPL,MSFT,GOOGL,SPY';
    fetchStub.resolves({
      ok: false,
      status: 503,
      json: async () => ({})
    });

    const res = await request(app).get('/stocks/quotes');
    expect(res.status).to.equal(200);
    expect(res.body.isStale).to.equal(true);
    expect(res.body.cachedAt).to.not.equal(warmCachedAt);
    expect(res.body.quotes.AAPL).to.not.have.property('error');
    expect(res.body.quotes.AAPL.c).to.equal(warmAaplPrice);
  });

  it('GET /stocks/quote/:symbol -> reads from shared cache and returns one quote', async () => {
    process.env.EDUCATIONAL_STOCK_SYMBOLS = 'AAPL,MSFT,NVDA,GOOGL,SPY';

    const warmCache = await request(app).get('/stocks/quotes');
    const res = await request(app).get('/stocks/quote/AAPL');

    expect(warmCache.status).to.equal(200);
    expect(res.status).to.equal(200);
    expect(fetchStub.callCount).to.equal(5);
    expect(res.body).to.include.keys('symbol', 'quote', 'isStale', 'cachedAt', 'expiresAt');
    expect(res.body.isStale).to.equal(false);
    expect(res.body.symbol).to.equal('AAPL');
    expect(res.body.quote).to.include.all.keys('c', 'd', 'dp', 'h', 'l', 'o', 'pc', 't');
  });

  it('GET /stocks/quote/:symbol -> returns 400 for invalid symbol', async () => {
    const res = await request(app).get('/stocks/quote/TOOLONG');

    expect(res.status).to.equal(400);
    expect(res.body).to.have.property('Error', 'Incorrect Stock Symbol');
    expect(fetchStub.callCount).to.equal(0);
  });

  it('GET /stocks/history/:symbol -> returns timeframe points after cache warm', async () => {
    process.env.EDUCATIONAL_STOCK_SYMBOLS = 'AAPL,MSFT,NVDA,GOOGL,SPY';

    const warmCache = await request(app).get('/stocks/quotes');
    const res = await request(app).get('/stocks/history/AAPL?tf=15m');

    expect(warmCache.status).to.equal(200);
    expect(res.status).to.equal(200);
    expect(res.body).to.include.keys('symbol', 'timeframe', 'points', 'isStale', 'cachedAt', 'expiresAt');
    expect(res.body.symbol).to.equal('AAPL');
    expect(res.body.timeframe).to.equal('15m');
    expect(res.body.points).to.be.an('array');
    expect(res.body.points.length).to.be.at.most(5);
  });

  it('GET /stocks/history/:symbol -> returns 400 for unsupported timeframe', async () => {
    const res = await request(app).get('/stocks/history/AAPL?tf=10m');

    expect(res.status).to.equal(400);
    expect(res.body).to.have.property('Error', 'Unsupported timeframe');
    expect(res.body).to.have.property('supported').that.is.an('array');
  });

  it('GET /stocks/history/:symbol -> hydrates history for non-tracked symbol on demand', async () => {
    process.env.EDUCATIONAL_STOCK_SYMBOLS = 'AAPL,MSFT,NVDA,GOOGL,SPY';

    const res = await request(app).get('/stocks/history/GOOG?tf=1m');

    expect(res.status).to.equal(200);
    expect(res.body.symbol).to.equal('GOOG');
    expect(res.body.timeframe).to.equal('1m');
    expect(res.body.points).to.be.an('array').with.length.greaterThan(0);
    expect(res.body.points.length).to.be.at.most(5);
  });
});
