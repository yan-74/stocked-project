import * as chai from 'chai';
import sinon from 'sinon';

import supabase from '../config/supabase.mjs';
import { cache60 } from '../middleware/cache-60.mjs';
import {
  PortfolioValuationError,
  refreshAllPortfolioValuations,
  refreshUserPortfolioValuations,
} from '../services/portfolio-valuations.mjs';

const expect = chai.expect;

function makeQuoteResponse(price) {
  return new Response(JSON.stringify({ c: price }), {
    status: 200,
    headers: { 'content-type': 'application/json' },
  });
}

function makeProfileSelectBuilder({ userId, data, error }) {
  return {
    select: sinon.stub().callsFake((fields) => {
      expect(fields).to.equal('id, balance');
      return {
        eq: sinon.stub().callsFake((field, value) => {
          expect(field).to.equal('id');
          expect(value).to.equal(userId);
          return {
            maybeSingle: async () => ({ data, error }),
          };
        }),
      };
    }),
  };
}

function makePortfolioSelectBuilder({ userId, data, error }) {
  return {
    select: sinon.stub().callsFake((fields) => {
      expect(fields).to.equal('id, stock_symbol, quantity');
      return {
        eq: async (field, value) => {
          expect(field).to.equal('user_id');
          expect(value).to.equal(userId);
          return { data, error };
        },
      };
    }),
  };
}

function makePortfolioUpdateBuilder({ userId, expectedRowId, expectedValuation, error = null }) {
  return {
    update: sinon.stub().callsFake((payload) => {
      expect(payload).to.deep.equal({ last_valuation: expectedValuation });
      return {
        eq: sinon.stub().callsFake((field, value) => {
          expect(field).to.equal('id');
          expect(value).to.equal(expectedRowId);
          return {
            eq: async (field2, value2) => {
              expect(field2).to.equal('user_id');
              expect(value2).to.equal(userId);
              return { error };
            },
          };
        }),
      };
    }),
  };
}

function makeProfileUpdateBuilder({ userId, expectedTotal, data, error }) {
  return {
    update: sinon.stub().callsFake((payload) => {
      expect(payload).to.deep.equal({ last_valuation: expectedTotal });
      return {
        eq: sinon.stub().callsFake((field, value) => {
          expect(field).to.equal('id');
          expect(value).to.equal(userId);
          return {
            select: sinon.stub().callsFake((fields) => {
              expect(fields).to.equal('last_valuation');
              return {
                maybeSingle: async () => ({ data, error }),
              };
            }),
          };
        }),
      };
    }),
  };
}

function makeSnapshotUpsertBuilder({ userId, expectedHoldingsValue, expectedCashBalance = 0 }) {
  return {
    upsert: sinon.stub().callsFake((payload, options) => {
      expect(payload.user_id).to.equal(userId);
      expect(payload.total_value).to.equal(expectedHoldingsValue + expectedCashBalance);
      expect(payload.holdings_value).to.equal(expectedHoldingsValue);
      expect(payload.cash_balance).to.equal(expectedCashBalance);
      expect(payload.snapshot_date).to.be.a('string');
      expect(options).to.deep.equal({ onConflict: 'user_id,snapshot_date' });

      return {
        select: sinon.stub().callsFake((fields) => {
          expect(fields).to.equal('user_id, snapshot_date, total_value, holdings_value, cash_balance');
          return {
            maybeSingle: async () => ({
              data: {
                user_id: userId,
                snapshot_date: '2026-03-13',
                total_value: expectedHoldingsValue + expectedCashBalance,
                holdings_value: expectedHoldingsValue,
                cash_balance: expectedCashBalance,
              },
              error: null,
            }),
          };
        }),
      };
    }),
  };
}

function makeProfilesListBuilder({ data, error }) {
  return {
    select: async (fields) => {
      expect(fields).to.equal('id');
      return { data, error };
    },
  };
}

async function expectPortfolioError(promise, expectedMessage, expectedStatus) {
  try {
    await promise;
    expect.fail('Expected PortfolioValuationError to be thrown');
  } catch (error) {
    expect(error).to.be.instanceOf(PortfolioValuationError);
    expect(error.message).to.equal(expectedMessage);
    if (expectedStatus !== undefined) {
      expect(error.status).to.equal(expectedStatus);
    }
  }
}

describe('portfolio valuations service', () => {
  let fetchStub;

  before(() => {
    process.env.SUPABASE_URL ||= 'https://example.supabase.co';
    process.env.SUPABASE_ANON_KEY ||= 'test-anon-key';
  });

  beforeEach(() => {
    cache60.flushAll();
    process.env.FINNHUB_API_KEY = 'test-finnhub-key';
    fetchStub = sinon.stub(globalThis, 'fetch').callsFake(async (url) => {
      const symbol = new URL(String(url)).searchParams.get('symbol');
      if (symbol === 'AAPL') return makeQuoteResponse(125);
      if (symbol === 'MSFT') return makeQuoteResponse(300);
      return makeQuoteResponse(100);
    });
  });

  afterEach(() => {
    sinon.restore();
    cache60.flushAll();
  });

  it('PortfolioValuationError -> uses default and custom status', () => {
    const defaultError = new PortfolioValuationError('default');
    const customError = new PortfolioValuationError('custom', 404);

    expect(defaultError).to.be.instanceOf(Error);
    expect(defaultError.name).to.equal('PortfolioValuationError');
    expect(defaultError.status).to.equal(500);
    expect(customError.status).to.equal(404);
  });

  it('refreshUserPortfolioValuations -> throws 400 when userId is missing', async () => {
    await expectPortfolioError(
      refreshUserPortfolioValuations(''),
      'Missing userId parameter',
      400,
    );
  });

  it('refreshUserPortfolioValuations -> throws when profile query fails', async () => {
    const fromStub = sinon.stub();
    fromStub.onFirstCall().returns(
      makeProfileSelectBuilder({
        userId: 'user-1',
        data: null,
        error: { message: 'profile query failed' },
      }),
    );
    sinon.stub(supabase, 'from').callsFake(fromStub);

    await expectPortfolioError(refreshUserPortfolioValuations('user-1'), 'profile query failed', 500);
  });

  it('refreshUserPortfolioValuations -> throws 404 when user does not exist', async () => {
    const fromStub = sinon.stub();
    fromStub.onFirstCall().returns(
      makeProfileSelectBuilder({
        userId: 'user-404',
        data: null,
        error: null,
      }),
    );
    sinon.stub(supabase, 'from').callsFake(fromStub);

    await expectPortfolioError(refreshUserPortfolioValuations('user-404'), 'User not found', 404);
  });

  it('refreshUserPortfolioValuations -> throws when portfolio query fails', async () => {
    const fromStub = sinon.stub();

    fromStub.onFirstCall().returns(
      makeProfileSelectBuilder({
        userId: 'user-1',
        data: { id: 'user-1', balance: 100 },
        error: null,
      }),
    );
    fromStub.onSecondCall().returns(
      makePortfolioSelectBuilder({
        userId: 'user-1',
        data: null,
        error: { message: 'portfolio query failed' },
      }),
    );

    sinon.stub(supabase, 'from').callsFake(fromStub);

    await expectPortfolioError(refreshUserPortfolioValuations('user-1'), 'portfolio query failed', 500);
  });

  it('refreshUserPortfolioValuations -> throws when per-holding update fails', async () => {
    const fromStub = sinon.stub();

    fromStub.onFirstCall().returns(
      makeProfileSelectBuilder({
        userId: 'user-1',
        data: { id: 'user-1' },
        error: null,
      }),
    );
    fromStub.onSecondCall().returns(
      makePortfolioSelectBuilder({
        userId: 'user-1',
        data: [{ id: 10, stock_symbol: 'AAPL', quantity: 2 }],
        error: null,
      }),
    );
    fromStub.onThirdCall().returns(
      makePortfolioUpdateBuilder({
        userId: 'user-1',
        expectedRowId: 10,
        expectedValuation: 250,
        error: { message: 'portfolio update failed' },
      }),
    );

    sinon.stub(supabase, 'from').callsFake(fromStub);

    await expectPortfolioError(refreshUserPortfolioValuations('user-1'), 'portfolio update failed', 500);
  });

  it('refreshUserPortfolioValuations -> throws when profile update fails', async () => {
    const fromStub = sinon.stub();

    fromStub.onFirstCall().returns(
      makeProfileSelectBuilder({
        userId: 'user-1',
        data: { id: 'user-1' },
        error: null,
      }),
    );
    fromStub.onSecondCall().returns(
      makePortfolioSelectBuilder({
        userId: 'user-1',
        data: [],
        error: null,
      }),
    );
    fromStub.onThirdCall().returns(
      makeProfileUpdateBuilder({
        userId: 'user-1',
        expectedTotal: 0,
        data: null,
        error: { message: 'profile update failed' },
      }),
    );

    sinon.stub(supabase, 'from').callsFake(fromStub);

    await expectPortfolioError(refreshUserPortfolioValuations('user-1'), 'profile update failed', 500);
  });

  it('refreshUserPortfolioValuations -> throws 404 when updated profile row is missing', async () => {
    const fromStub = sinon.stub();

    fromStub.onFirstCall().returns(
      makeProfileSelectBuilder({
        userId: 'user-1',
        data: { id: 'user-1' },
        error: null,
      }),
    );
    fromStub.onSecondCall().returns(
      makePortfolioSelectBuilder({
        userId: 'user-1',
        data: [],
        error: null,
      }),
    );
    fromStub.onThirdCall().returns(
      makeProfileUpdateBuilder({
        userId: 'user-1',
        expectedTotal: 0,
        data: null,
        error: null,
      }),
    );

    sinon.stub(supabase, 'from').callsFake(fromStub);

    await expectPortfolioError(refreshUserPortfolioValuations('user-1'), 'User not found', 404);
  });

  it('refreshUserPortfolioValuations -> returns refresh summary for a valid user', async () => {
    const fromStub = sinon.stub();

    fromStub.onFirstCall().returns(
      makeProfileSelectBuilder({
        userId: 'user-1',
        data: { id: 'user-1' },
        error: null,
      }),
    );
    fromStub.onSecondCall().returns(
      makePortfolioSelectBuilder({
        userId: 'user-1',
        data: [
          { id: 10, stock_symbol: 'AAPL', quantity: '2' },
          { id: 11, stock_symbol: 'MSFT', quantity: 'not-a-number' },
        ],
        error: null,
      }),
    );
    fromStub.onThirdCall().returns(
      makePortfolioUpdateBuilder({
        userId: 'user-1',
        expectedRowId: 10,
        expectedValuation: 250,
      }),
    );
    fromStub.onCall(3).returns(
      makePortfolioUpdateBuilder({
        userId: 'user-1',
        expectedRowId: 11,
        expectedValuation: 0,
      }),
    );
    fromStub.onCall(4).returns(
      makeProfileUpdateBuilder({
        userId: 'user-1',
        expectedTotal: 250,
        data: { last_valuation: '250' },
        error: null,
      }),
    );
    fromStub.onCall(5).returns(
      makeSnapshotUpsertBuilder({
        userId: 'user-1',
        expectedHoldingsValue: 250,
        expectedCashBalance: 0,
      }),
    );

    sinon.stub(supabase, 'from').callsFake(fromStub);

    const result = await refreshUserPortfolioValuations('user-1');

    expect(result).to.deep.equal({
      user_id: 'user-1',
      holdings_updated: 2,
      last_valuation: 250,
    });
    expect(fetchStub.calledTwice).to.equal(true);
  });

  it('refreshAllPortfolioValuations -> throws when listing users fails', async () => {
    const fromStub = sinon.stub();
    fromStub.onFirstCall().returns(
      makeProfilesListBuilder({
        data: null,
        error: { message: 'profiles list failed' },
      }),
    );

    sinon.stub(supabase, 'from').callsFake(fromStub);

    await expectPortfolioError(refreshAllPortfolioValuations(), 'profiles list failed', 500);
  });

  it('refreshAllPortfolioValuations -> reports partial failures per user', async () => {
    const fromStub = sinon.stub();

    fromStub.onFirstCall().returns(
      makeProfilesListBuilder({
        data: [{ id: 'user-1' }, { id: 'user-404' }],
        error: null,
      }),
    );

    fromStub.onSecondCall().returns(
      makeProfileSelectBuilder({
        userId: 'user-1',
        data: { id: 'user-1', balance: 50 },
        error: null,
      }),
    );
    fromStub.onThirdCall().returns(
      makePortfolioSelectBuilder({
        userId: 'user-1',
        data: [],
        error: null,
      }),
    );
    fromStub.onCall(3).returns(
      makeProfileUpdateBuilder({
        userId: 'user-1',
        expectedTotal: 0,
        data: { last_valuation: 0 },
        error: null,
      }),
    );

    fromStub.onCall(4).returns(
      makeSnapshotUpsertBuilder({
        userId: 'user-1',
        expectedHoldingsValue: 0,
        expectedCashBalance: 50,
      }),
    );

    fromStub.onCall(5).returns(
      makeProfileSelectBuilder({
        userId: 'user-404',
        data: null,
        error: null,
      }),
    );

    sinon.stub(supabase, 'from').callsFake(fromStub);

    const result = await refreshAllPortfolioValuations();

    expect(result).to.deep.equal({
      scannedUsers: 2,
      refreshedUsers: 1,
      failures: [
        {
          userId: 'user-404',
          message: 'User not found',
        },
      ],
    });
  });

  it('refreshAllPortfolioValuations -> uses unknown error fallback when failure has no message', async () => {
    const fromStub = sinon.stub();

    fromStub.onFirstCall().returns(
      makeProfilesListBuilder({
        data: [{ id: 'user-1' }],
        error: null,
      }),
    );
    fromStub.onSecondCall().callsFake(() => {
      throw null;
    });

    sinon.stub(supabase, 'from').callsFake(fromStub);

    const result = await refreshAllPortfolioValuations();

    expect(result).to.deep.equal({
      scannedUsers: 1,
      refreshedUsers: 0,
      failures: [
        {
          userId: 'user-1',
          message: 'Unknown refresh error',
        },
      ],
    });
  });
});
