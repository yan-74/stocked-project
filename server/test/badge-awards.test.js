import * as chai from 'chai';
import sinon from 'sinon';
import request from 'supertest';
import express from 'express';

import badgeRouter from '../routes/badge-awards.mjs';
import supabase from '../config/supabase.mjs';

const expect = chai.expect;

describe('Badge Awards API', () => {
  let app;

  before(() => {
    app = express();
    app.use(express.json());
    app.use('/badges', badgeRouter);
  });

  afterEach(() => sinon.restore());

  it('POST /badges/check -> 401 without Authorization header', async () => {
    const res = await request(app).post('/badges/check');
    expect(res.status).to.equal(401);
    expect(res.body).to.have.property('error');
  });

  it('POST /badges/check -> awards bronze badge when course 1 is completed', async () => {
    // Stub auth to return a user
    sinon.stub(supabase.auth, 'getUser').resolves({ 
      data: { user: { id: 'user-1' } }, 
      error: null 
    });

    const fromStub = sinon.stub(supabase, 'from');

    // Profile query (current badges)
    fromStub.withArgs('profiles').returns({
      select: () => ({
        eq: () => ({
          single: async () => ({ 
            data: { badges: ['start'] }, 
            error: null 
          }),
        }),
      }),
      update: () => ({
        eq: async () => ({ data: null, error: null }),
      }),
    });

    // Course 1 lessons query (visit-based)
    let callCount = 0;
    fromStub.withArgs('lessons').returns({
      select: () => ({
        eq: async (column, value) => {
          if (column === 'course_id') {
            callCount++;
            if (callCount === 1 && value === 1) {
              return { 
                data: [
                  { id: 'lesson-1' }, 
                  { id: 'lesson-2' }
                ], 
                error: null 
              };
            } else if (callCount === 2 && value === 2) {
              // Course 2 not complete
              return { 
                data: [
                  { id: 'lesson-3', title: 'Equilibrium' }
                ], 
                error: null 
              };
            }
          }
          return { data: [], error: null };
        },
      }),
    });

    // Users lessons query (all visited)
    fromStub.withArgs('users_lessons').returns({
      select: () => ({
        eq: (col, val) => {
          if (col === 'user_id') {
            return {
              in: async () => ({ 
                data: [
                  { lesson_id: 'lesson-1' },
                  { lesson_id: 'lesson-2' }
                ], 
                error: null 
              }),
              eq: () => ({
                single: async () => ({ 
                  data: null, 
                  error: { message: 'Not found' } 
                }),
              }),
            };
          }
          return {
            in: async () => ({ data: [], error: null }),
          };
        },
      }),
    });

    const res = await request(app)
      .post('/badges/check')
      .set('Authorization', 'Bearer test-token');

    expect(res.status).to.equal(200);
    expect(res.body).to.have.property('newBadges');
    expect(res.body.newBadges).to.include('bronze');
    expect(res.body).to.have.property('allBadges');
    expect(res.body.allBadges).to.include('start');
    expect(res.body.allBadges).to.include('bronze');
  });

  it('POST /badges/check -> awards silver badge when course 2 is completed', async () => {
    sinon.stub(supabase.auth, 'getUser').resolves({ 
      data: { user: { id: 'user-2' } }, 
      error: null 
    });

    const fromStub = sinon.stub(supabase, 'from');

    // Profile query (already has bronze, not silver)
    fromStub.withArgs('profiles').returns({
      select: () => ({
        eq: () => ({
          single: async () => ({ 
            data: { badges: ['start', 'bronze'] }, 
            error: null 
          }),
        }),
      }),
      update: () => ({
        eq: async () => ({ data: null, error: null }),
      }),
    });

    // Lessons query - Course 2 hybrid tracking
    fromStub.withArgs('lessons').returns({
      select: () => ({
        eq: async (column, value) => {
          if (column === 'course_id' && value === 2) {
            return { 
              data: [
                { id: 'lesson-3', title: 'Equilibrium' },
                { id: 'lesson-4', title: 'Break of Structure' },
                { id: 'lesson-5', title: 'Liquidity' }
              ], 
              error: null 
            };
          }
          return { data: [], error: null };
        },
      }),
    });

    // Users lessons query - Equilibrium is visited
    fromStub.withArgs('users_lessons').returns({
      select: () => ({
        eq: (col, val) => {
          if (col === 'user_id') {
            return {
              eq: (col2, val2) => {
                if (col2 === 'lesson_id' && val2 === 'lesson-3') {
                  return {
                    single: async () => ({ 
                      data: { lesson_id: 'lesson-3' }, 
                      error: null 
                    }),
                  };
                }
                return {
                  single: async () => ({ 
                    data: null, 
                    error: { message: 'Not found' } 
                  }),
                };
              },
            };
          }
          return {
            eq: () => ({
              single: async () => ({ data: null, error: null }),
            }),
          };
        },
      }),
    });

    // Exercises query for lessons 4 & 5
    fromStub.withArgs('exercises').returns({
      select: () => ({
        in: async (column, values) => {
          if (column === 'lesson_id' && (values.includes('lesson-4') || values.includes('lesson-5'))) {
            return {
              data: [
                { id: 'ex-1', lesson_id: 'lesson-4' },
                { id: 'ex-2', lesson_id: 'lesson-5' }
              ],
              error: null
            };
          }
          return { data: [], error: null };
        },
      }),
    });

    // Users exercises query (all completed)
    fromStub.withArgs('users_exercises').returns({
      select: () => ({
        eq: (col, val) => {
          if (col === 'user_id') {
            return {
              in: async (column, values) => {
                if (column === 'exercise_id' && (values.includes('ex-1') || values.includes('ex-2'))) {
                  return {
                    data: [
                      { exercise_id: 'ex-1', progress: 1 },
                      { exercise_id: 'ex-2', progress: 1 }
                    ],
                    error: null
                  };
                }
                return { data: [], error: null };
              },
            };
          }
          return {
            in: async () => ({ data: [], error: null }),
          };
        },
      }),
    });

    const res = await request(app)
      .post('/badges/check')
      .set('Authorization', 'Bearer test-token');

    expect(res.status).to.equal(200);
    expect(res.body).to.have.property('newBadges');
    expect(res.body.newBadges).to.include('silver');
    expect(res.body).to.have.property('allBadges');
    expect(res.body.allBadges).to.include('bronze');
    expect(res.body.allBadges).to.include('silver');
  });

  it('POST /badges/check -> returns no new badges when courses incomplete', async () => {
    sinon.stub(supabase.auth, 'getUser').resolves({ 
      data: { user: { id: 'user-3' } }, 
      error: null 
    });

    const fromStub = sinon.stub(supabase, 'from');

    // Profile query
    fromStub.withArgs('profiles').returns({
      select: () => ({
        eq: () => ({
          single: async () => ({ 
            data: { badges: ['start'] }, 
            error: null 
          }),
        }),
      }),
    });

    // Course 1 lessons query (incomplete - only 1 of 2 visited)
    let callCount = 0;
    fromStub.withArgs('lessons').returns({
      select: () => ({
        eq: async (column, value) => {
          if (column === 'course_id') {
            callCount++;
            if (callCount === 1 && value === 1) {
              return { 
                data: [
                  { id: 'lesson-1' }, 
                  { id: 'lesson-2' }
                ], 
                error: null 
              };
            } else if (callCount === 2 && value === 2) {
              return { 
                data: [
                  { id: 'lesson-3', title: 'Equilibrium' }
                ], 
                error: null 
              };
            }
          }
          return { data: [], error: null };
        },
      }),
    });

    // Users lessons query (only one visited)
    fromStub.withArgs('users_lessons').returns({
      select: () => ({
        eq: (col, val) => {
          if (col === 'user_id') {
            return {
              in: async () => ({ 
                data: [{ lesson_id: 'lesson-1' }], 
                error: null 
              }),
              eq: () => ({
                single: async () => ({ 
                  data: null, 
                  error: { message: 'Not found' } 
                }),
              }),
            };
          }
          return {
            in: async () => ({ data: [], error: null }),
          };
        },
      }),
    });

    const res = await request(app)
      .post('/badges/check')
      .set('Authorization', 'Bearer test-token');

    expect(res.status).to.equal(200);
    expect(res.body).to.have.property('newBadges');
    expect(res.body.newBadges).to.be.an('array').that.is.empty;
    expect(res.body).to.have.property('allBadges');
    expect(res.body.allBadges).to.deep.equal(['start']);
  });

  it('POST /badges/check -> does not award bronze twice', async () => {
    sinon.stub(supabase.auth, 'getUser').resolves({ 
      data: { user: { id: 'user-4' } }, 
      error: null 
    });

    const fromStub = sinon.stub(supabase, 'from');

    // Profile query (already has bronze)
    fromStub.withArgs('profiles').returns({
      select: () => ({
        eq: () => ({
          single: async () => ({ 
            data: { badges: ['start', 'bronze'] }, 
            error: null 
          }),
        }),
      }),
    });

    // Course 1 complete, but bronze already awarded
    let callCount = 0;
    fromStub.withArgs('lessons').returns({
      select: () => ({
        eq: async (column, value) => {
          if (column === 'course_id') {
            callCount++;
            if (callCount === 1 && value === 1) {
              return { 
                data: [
                  { id: 'lesson-1' }, 
                  { id: 'lesson-2' }
                ], 
                error: null 
              };
            } else if (callCount === 2 && value === 2) {
              return { 
                data: [
                  { id: 'lesson-3', title: 'Equilibrium' }
                ], 
                error: null 
              };
            }
          }
          return { data: [], error: null };
        },
      }),
    });

    fromStub.withArgs('users_lessons').returns({
      select: () => ({
        eq: (col, val) => {
          if (col === 'user_id') {
            return {
              in: async () => ({ 
                data: [
                  { lesson_id: 'lesson-1' },
                  { lesson_id: 'lesson-2' }
                ], 
                error: null 
              }),
              eq: () => ({
                single: async () => ({ 
                  data: null, 
                  error: { message: 'Not found' } 
                }),
              }),
            };
          }
          return {
            in: async () => ({ data: [], error: null }),
          };
        },
      }),
    });

    const res = await request(app)
      .post('/badges/check')
      .set('Authorization', 'Bearer test-token');

    expect(res.status).to.equal(200);
    expect(res.body.newBadges).to.be.an('array').that.is.empty;
    expect(res.body.allBadges).to.deep.equal(['start', 'bronze']);
  });

  it('POST /badges/check -> returns 500 when profile query fails', async () => {
    sinon.stub(supabase.auth, 'getUser').resolves({ 
      data: { user: { id: 'user-5' } }, 
      error: null 
    });

    const fromStub = sinon.stub(supabase, 'from');

    // Profile query fails
    fromStub.withArgs('profiles').returns({
      select: () => ({
        eq: () => ({
          single: async () => ({ 
            data: null, 
            error: { message: 'Database error' } 
          }),
        }),
      }),
    });

    const res = await request(app)
      .post('/badges/check')
      .set('Authorization', 'Bearer test-token');

    expect(res.status).to.equal(500);
    expect(res.body).to.have.property('error');
  });

  it('POST /badges/check -> returns 500 when badge update fails', async () => {
    sinon.stub(supabase.auth, 'getUser').resolves({ 
      data: { user: { id: 'user-6' } }, 
      error: null 
    });

    const fromStub = sinon.stub(supabase, 'from');

    // Profile query succeeds
    fromStub.withArgs('profiles').returns({
      select: () => ({
        eq: () => ({
          single: async () => ({ 
            data: { badges: ['start'] }, 
            error: null 
          }),
        }),
      }),
      // Update fails
      update: () => ({
        eq: async () => ({ 
          data: null, 
          error: { message: 'Update failed' } 
        }),
      }),
    });

    // Course 1 complete
    let callCount = 0;
    fromStub.withArgs('lessons').returns({
      select: () => ({
        eq: async (column, value) => {
          if (column === 'course_id') {
            callCount++;
            if (callCount === 1 && value === 1) {
              return { 
                data: [
                  { id: 'lesson-1' }, 
                  { id: 'lesson-2' }
                ], 
                error: null 
              };
            } else if (callCount === 2 && value === 2) {
              return { 
                data: [
                  { id: 'lesson-3', title: 'Equilibrium' }
                ], 
                error: null 
              };
            }
          }
          return { data: [], error: null };
        },
      }),
    });

    fromStub.withArgs('users_lessons').returns({
      select: () => ({
        eq: (col, val) => {
          if (col === 'user_id') {
            return {
              in: async () => ({ 
                data: [
                  { lesson_id: 'lesson-1' },
                  { lesson_id: 'lesson-2' }
                ], 
                error: null 
              }),
              eq: () => ({
                single: async () => ({ 
                  data: null, 
                  error: { message: 'Not found' } 
                }),
              }),
            };
          }
          return {
            in: async () => ({ data: [], error: null }),
          };
        },
      }),
    });

    const res = await request(app)
      .post('/badges/check')
      .set('Authorization', 'Bearer test-token');

    expect(res.status).to.equal(500);
    expect(res.body).to.have.property('error');
  });

  it('POST /badges/check -> handles exercise-based course completion (course 3+)', async () => {
    sinon.stub(supabase.auth, 'getUser').resolves({ 
      data: { user: { id: 'user-7' } }, 
      error: null 
    });

    const fromStub = sinon.stub(supabase, 'from');

    // Profile query
    fromStub.withArgs('profiles').returns({
      select: () => ({
        eq: () => ({
          single: async () => ({ 
            data: { badges: ['start', 'bronze', 'silver'] }, 
            error: null 
          }),
        }),
      }),
    });

    // Courses 1 and 2 already complete (bronze and silver awarded)
    // Would check course 3+ which uses exercise-based tracking
    let callCount = 0;
    fromStub.withArgs('lessons').returns({
      select: () => ({
        eq: async (column, value) => {
          if (column === 'course_id') {
            callCount++;
            if (callCount === 1 && value === 1) {
              return { 
                data: [{ id: 'lesson-1' }], 
                error: null 
              };
            } else if (callCount === 2 && value === 2) {
              return { 
                data: [{ id: 'lesson-3', title: 'Equilibrium' }], 
                error: null 
              };
            }
          }
          return { data: [], error: null };
        },
      }),
    });

    fromStub.withArgs('users_lessons').returns({
      select: () => ({
        eq: (col, val) => {
          if (col === 'user_id') {
            return {
              in: async () => ({ 
                data: [{ lesson_id: 'lesson-1' }], 
                error: null 
              }),
              eq: () => ({
                single: async () => ({ 
                  data: { lesson_id: 'lesson-3' }, 
                  error: null 
                }),
              }),
            };
          }
          return {
            in: async () => ({ data: [], error: null }),
          };
        },
      }),
    });

    const res = await request(app)
      .post('/badges/check')
      .set('Authorization', 'Bearer test-token');

    expect(res.status).to.equal(200);
    expect(res.body.newBadges).to.be.an('array').that.is.empty;
    expect(res.body.allBadges).to.include('bronze');
    expect(res.body.allBadges).to.include('silver');
  });

  it('POST /badges/check -> skips badge awarding for partner accounts (account_type)', async () => {
    // Stub auth to return a partner user
    sinon.stub(supabase.auth, 'getUser').resolves({ 
      data: { user: { id: 'partner-user-1' } }, 
      error: null 
    });

    const fromStub = sinon.stub(supabase, 'from');

    // Profile query returns partner account_type
    fromStub.withArgs('profiles').returns({
      select: () => ({
        eq: () => ({
          maybeSingle: async () => ({ 
            data: { account_type: 'partner', badges: ['start'] }, 
            error: null 
          }),
        }),
      }),
    });

    const res = await request(app)
      .post('/badges/check')
      .set('Authorization', 'Bearer test-token');

    expect(res.status).to.equal(200);
    expect(res.body.skipped).to.equal(true);
    expect(res.body.reason).to.equal('Partners cannot earn badges');
    expect(res.body.newBadges).to.be.an('array').that.is.empty;
    expect(res.body.allBadges).to.deep.equal(['start']);
  });

  it('POST /badges/check -> skips badge awarding for partner accounts (is_partner flag)', async () => {
    // Stub auth to return a partner user
    sinon.stub(supabase.auth, 'getUser').resolves({ 
      data: { user: { id: 'partner-user-2' } }, 
      error: null 
    });

    const fromStub = sinon.stub(supabase, 'from');

    // Profile query returns is_partner flag
    fromStub.withArgs('profiles').returns({
      select: () => ({
        eq: () => ({
          maybeSingle: async () => ({ 
            data: { is_partner: true, badges: ['start'] }, 
            error: null 
          }),
        }),
      }),
    });

    const res = await request(app)
      .post('/badges/check')
      .set('Authorization', 'Bearer test-token');

    expect(res.status).to.equal(200);
    expect(res.body.skipped).to.equal(true);
    expect(res.body.reason).to.equal('Partners cannot earn badges');
    expect(res.body.newBadges).to.be.an('array').that.is.empty;
    expect(res.body.allBadges).to.deep.equal(['start']);
  });

  it('POST /badges/check -> regular users can still earn badges', async () => {
    // Stub auth to return a regular user
    sinon.stub(supabase.auth, 'getUser').resolves({ 
      data: { user: { id: 'regular-user-1' } }, 
      error: null 
    });

    const fromStub = sinon.stub(supabase, 'from');

    // Profile query returns regular user (not partner)
    let profileQueryCount = 0;
    fromStub.withArgs('profiles').returns({
      select: () => ({
        eq: () => ({
          maybeSingle: async () => {
            // First call: check if partner
            profileQueryCount++;
            if (profileQueryCount === 1) {
              return { 
                data: { account_type: null, is_partner: false }, 
                error: null 
              };
            }
            // Second call: get current badges
            return { 
              data: { badges: ['start'] }, 
              error: null 
            };
          },
          single: async () => ({ 
            data: { badges: ['start'] }, 
            error: null 
          }),
        }),
      }),
      update: () => ({
        eq: async () => ({ data: null, error: null }),
      }),
    });

    // Course 1 lessons (visit-based)
    fromStub.withArgs('lessons').returns({
      select: () => ({
        eq: async (column, value) => {
          if (column === 'course_id' && value === 1) {
            return { 
              data: [
                { id: 'lesson-1' }, 
                { id: 'lesson-2' }
              ], 
              error: null 
            };
          }
          return { data: [], error: null };
        },
      }),
    });

    // Users lessons (all visited)
    fromStub.withArgs('users_lessons').returns({
      select: () => ({
        eq: () => ({
          in: async () => ({ 
            data: [
              { lesson_id: 'lesson-1' },
              { lesson_id: 'lesson-2' }
            ], 
            error: null 
          }),
        }),
      }),
    });

    const res = await request(app)
      .post('/badges/check')
      .set('Authorization', 'Bearer test-token');

    expect(res.status).to.equal(200);
    expect(res.body.skipped).to.be.undefined;
    expect(res.body.newBadges).to.be.an('array');
    expect(res.body.allBadges).to.include('bronze');
  });
});


