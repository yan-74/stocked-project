import * as chai from 'chai';
import sinon from 'sinon';

import {
  calculateNextStreak,
  recordUserActivity
} from '../services/streak.mjs';

const expect = chai.expect;

function makeProfileSelectResult(profile) {
  return {
    select: sinon.stub().returns({
      eq: sinon.stub().callsFake((field, value) => {
        expect(field).to.equal('id');
        expect(value).to.equal('user-1');
        return {
          maybeSingle: async () => ({ data: profile, error: null })
        };
      })
    })
  };
}

function makeProfileUpdateResult(expectedUpdate) {
  return {
    update: sinon.stub().callsFake((payload) => {
      expect(payload).to.deep.equal(expectedUpdate);
      return {
        eq: async (field, value) => {
          expect(field).to.equal('id');
          expect(value).to.equal('user-1');
          return { error: null };
        }
      };
    })
  };
}

describe('streak service', () => {
  afterEach(() => {
    sinon.restore();
  });

  it('calculateNextStreak -> returns first-day streak when user has no prior activity', () => {
    const result = calculateNextStreak(0, null, '2026-03-06T12:00:00.000Z');

    expect(result).to.deep.equal({
      nextStreak: 1,
      nextActiveDate: '2026-03-06',
      shouldUpdateProfile: true,
      reason: 'first-activity'
    });
  });

  it('recordUserActivity -> sets streak to 1 for first-ever activity', async () => {
    const fromStub = sinon.stub();

    fromStub.onFirstCall().returns(
      makeProfileSelectResult({
        current_streak: 0,
        last_active_date: null
      })
    );

    fromStub.onSecondCall().returns({
      upsert: sinon.stub().callsFake(async (payload, options) => {
        expect(payload).to.deep.equal({
          user_id: 'user-1',
          activity_date: '2026-03-06',
          activity_type: 'login'
        });
        expect(options).to.deep.equal({
          onConflict: 'user_id,activity_date,activity_type',
          ignoreDuplicates: true
        });
        return { error: null };
      })
    });

    fromStub.onThirdCall().returns(
      makeProfileUpdateResult({
        current_streak: 1,
        last_active_date: '2026-03-06'
      })
    );

    const result = await recordUserActivity('user-1', 'login', {
      now: '2026-03-06T12:00:00.000Z',
      supabaseClient: { from: fromStub }
    });

    expect(result).to.deep.equal({
      current_streak: 1,
      last_active_date: '2026-03-06',
      activity_date: '2026-03-06',
      activity_type: 'login',
      did_update_profile: true,
      reason: 'first-activity'
    });
    expect(fromStub.callCount).to.equal(3);
    expect(fromStub.getCall(0).args[0]).to.equal('profiles');
    expect(fromStub.getCall(1).args[0]).to.equal('user_activity');
    expect(fromStub.getCall(2).args[0]).to.equal('profiles');
  });

  it('recordUserActivity -> increments streak when last active date was yesterday', async () => {
    const fromStub = sinon.stub();

    fromStub.onFirstCall().returns(
      makeProfileSelectResult({
        current_streak: 4,
        last_active_date: '2026-03-05'
      })
    );

    fromStub.onSecondCall().returns({
      upsert: sinon.stub().resolves({ error: null })
    });

    fromStub.onThirdCall().returns(
      makeProfileUpdateResult({
        current_streak: 5,
        last_active_date: '2026-03-06'
      })
    );

    const result = await recordUserActivity('user-1', 'lesson', {
      now: '2026-03-06T12:00:00.000Z',
      supabaseClient: { from: fromStub }
    });

    expect(result.current_streak).to.equal(5);
    expect(result.last_active_date).to.equal('2026-03-06');
    expect(result.did_update_profile).to.equal(true);
    expect(result.reason).to.equal('consecutive-day');
  });

  it('recordUserActivity -> resets streak to 1 after a gap', async () => {
    const fromStub = sinon.stub();

    fromStub.onFirstCall().returns(
      makeProfileSelectResult({
        current_streak: 9,
        last_active_date: '2026-03-03'
      })
    );

    fromStub.onSecondCall().returns({
      upsert: sinon.stub().resolves({ error: null })
    });

    fromStub.onThirdCall().returns(
      makeProfileUpdateResult({
        current_streak: 1,
        last_active_date: '2026-03-06'
      })
    );

    const result = await recordUserActivity('user-1', 'trade', {
      now: '2026-03-06T12:00:00.000Z',
      supabaseClient: { from: fromStub }
    });

    expect(result.current_streak).to.equal(1);
    expect(result.did_update_profile).to.equal(true);
    expect(result.reason).to.equal('streak-reset');
  });

  it('recordUserActivity -> does not increment streak when user already had activity today', async () => {
    const fromStub = sinon.stub();

    fromStub.onFirstCall().returns(
      makeProfileSelectResult({
        current_streak: 6,
        last_active_date: '2026-03-06'
      })
    );

    fromStub.onSecondCall().returns({
      upsert: sinon.stub().callsFake(async (payload) => {
        expect(payload).to.include({
          user_id: 'user-1',
          activity_date: '2026-03-06',
          activity_type: 'trade'
        });
        return { error: null };
      })
    });

    const result = await recordUserActivity('user-1', 'trade', {
      now: '2026-03-06T23:59:59.000Z',
      supabaseClient: { from: fromStub }
    });

    expect(result).to.deep.equal({
      current_streak: 6,
      last_active_date: '2026-03-06',
      activity_date: '2026-03-06',
      activity_type: 'trade',
      did_update_profile: false,
      reason: 'already-active-today'
    });
    expect(fromStub.callCount).to.equal(2);
  });
});
