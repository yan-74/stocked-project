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

  it('POST /badges/check -> awards start badge when any single official course is completed', async () => {
    sinon.stub(supabase.auth, 'getUser').resolves({
      data: { user: { id: 'user-1' } },
      error: null,
    });

    const fromStub = sinon.stub(supabase, 'from');

    fromStub.withArgs('profiles').returns({
      select: () => ({
        eq: () => ({
          maybeSingle: async () => ({
            data: { account_type: null, is_partner: false },
            error: null,
          }),
          single: async () => ({
            data: { badges: [] },
            error: null,
          }),
        }),
      }),
      update: () => ({
        eq: async () => ({ data: null, error: null }),
      }),
    });

    fromStub.withArgs('users_courses').returns({
      select: () => ({
        eq: () => ({
          eq: (column, value) => ({
            maybeSingle: async () => {
              if (column === 'course_id' && Number(value) === 7) {
                return { data: { progress: 100 }, error: null };
              }
              return { data: null, error: null };
            },
          }),
        }),
      }),
    });

    fromStub.withArgs('lessons').returns({
      select: () => ({
        eq: async (column, value) => {
          if (column === 'course_id' && Number(value) === 7) {
            return {
              data: [{ id: 'lesson-7-1' }, { id: 'lesson-7-2' }],
              error: null,
            };
          }
          return { data: [], error: null };
        },
      }),
    });

    fromStub.withArgs('exercises').returns({
      select: () => ({
        in: async () => ({
          data: [
            { id: 'ex-7-1', lesson_id: 'lesson-7-1' },
            { id: 'ex-7-2', lesson_id: 'lesson-7-2' },
          ],
          error: null,
        }),
      }),
    });

    fromStub.withArgs('users_exercises').returns({
      select: () => ({
        eq: () => ({
          in: async () => ({
            data: [
              { exercise_id: 'ex-7-1', progress: 100 },
              { exercise_id: 'ex-7-2', progress: 100 },
            ],
            error: null,
          }),
        }),
      }),
    });

    const res = await request(app)
      .post('/badges/check')
      .set('Authorization', 'Bearer test-token');

    expect(res.status).to.equal(200);
    expect(res.body.newBadges).to.include('start');
    expect(res.body.allBadges).to.include('start');
  });

  it('POST /badges/check -> awards bronze badge when two official courses are completed', async () => {
    sinon.stub(supabase.auth, 'getUser').resolves({
      data: { user: { id: 'user-2' } },
      error: null,
    });

    const fromStub = sinon.stub(supabase, 'from');

    fromStub.withArgs('profiles').returns({
      select: () => ({
        eq: () => ({
          maybeSingle: async () => ({
            data: { account_type: null, is_partner: false },
            error: null,
          }),
          single: async () => ({
            data: { badges: ['start'] },
            error: null,
          }),
        }),
      }),
      update: () => ({
        eq: async () => ({ data: null, error: null }),
      }),
    });

    fromStub.withArgs('users_courses').returns({
      select: () => ({
        eq: () => ({
          eq: (column, value) => ({
            maybeSingle: async () => {
              const courseId = Number(value);
              if (courseId === 3 || courseId === 7) {
                return { data: { progress: 100 }, error: null };
              }
              return { data: null, error: null };
            },
          }),
        }),
      }),
    });

    fromStub.withArgs('lessons').returns({
      select: () => ({
        eq: async (column, value) => {
          const courseId = Number(value);
          if (column === 'course_id' && courseId === 3) {
            return {
              data: [
                { id: 'lesson-3-1' },
                { id: 'lesson-3-2' },
              ],
              error: null,
            };
          }
          if (column === 'course_id' && courseId === 7) {
            return {
              data: [
                { id: 'lesson-7-1' },
                { id: 'lesson-7-2' },
              ],
              error: null,
            };
          }
          return { data: [], error: null };
        },
      }),
    });

    fromStub.withArgs('exercises').returns({
      select: () => ({
        in: async (column, lessonIds) => {
          const ids = new Set(lessonIds);
          if (column === 'lesson_id' && ids.has('lesson-3-1')) {
            return {
              data: [
                { id: 'ex-3-1', lesson_id: 'lesson-3-1' },
                { id: 'ex-3-2', lesson_id: 'lesson-3-2' },
              ],
              error: null,
            };
          }
          if (column === 'lesson_id' && ids.has('lesson-7-1')) {
            return {
              data: [
                { id: 'ex-7-1', lesson_id: 'lesson-7-1' },
                { id: 'ex-7-2', lesson_id: 'lesson-7-2' },
              ],
              error: null,
            };
          }
          return { data: [], error: null };
        },
      }),
    });

    fromStub.withArgs('users_exercises').returns({
      select: () => ({
        eq: () => ({
          in: async (column, exerciseIds) => {
            const ids = new Set(exerciseIds);
            if (column === 'exercise_id' && ids.has('ex-3-1')) {
              return {
                data: [
                  { exercise_id: 'ex-3-1', progress: 100 },
                  { exercise_id: 'ex-3-2', progress: 100 },
                ],
                error: null,
              };
            }
            if (column === 'exercise_id' && ids.has('ex-7-1')) {
              return {
                data: [
                  { exercise_id: 'ex-7-1', progress: 100 },
                  { exercise_id: 'ex-7-2', progress: 100 },
                ],
                error: null,
              };
            }
            return { data: [], error: null };
          },
        }),
      }),
    });

    const res = await request(app)
      .post('/badges/check')
      .set('Authorization', 'Bearer test-token');

    expect(res.status).to.equal(200);
    expect(res.body.newBadges).to.include('bronze');
    expect(res.body.allBadges).to.include('bronze');
  });

  it('POST /badges/check -> does not award badge if course is marked complete but lessons are incomplete', async () => {
    sinon.stub(supabase.auth, 'getUser').resolves({
      data: { user: { id: 'user-3' } },
      error: null,
    });

    const fromStub = sinon.stub(supabase, 'from');

    fromStub.withArgs('profiles').returns({
      select: () => ({
        eq: () => ({
          maybeSingle: async () => ({
            data: { account_type: null, is_partner: false },
            error: null,
          }),
          single: async () => ({
            data: { badges: [] },
            error: null,
          }),
        }),
      }),
    });

    fromStub.withArgs('users_courses').returns({
      select: () => ({
        eq: () => ({
          eq: (column, value) => ({
            maybeSingle: async () => {
              if (column === 'course_id' && Number(value) === 1) {
                return { data: { progress: 100 }, error: null };
              }
              return { data: null, error: null };
            },
          }),
        }),
      }),
    });

    fromStub.withArgs('lessons').returns({
      select: () => ({
        eq: async () => ({
          data: [{ id: 'lesson-1' }, { id: 'lesson-2' }],
          error: null,
        }),
      }),
    });

    fromStub.withArgs('users_lessons').returns({
      select: () => ({
        eq: () => ({
          in: async () => ({
            data: [{ lesson_id: 'lesson-1' }],
            error: null,
          }),
        }),
      }),
    });

    const res = await request(app)
      .post('/badges/check')
      .set('Authorization', 'Bearer test-token');

    expect(res.status).to.equal(200);
    expect(res.body.newBadges).to.deep.equal([]);
    expect(res.body.allBadges).to.deep.equal([]);
  });

  it('POST /badges/check -> skips partner accounts', async () => {
    sinon.stub(supabase.auth, 'getUser').resolves({
      data: { user: { id: 'partner-1' } },
      error: null,
    });

    const fromStub = sinon.stub(supabase, 'from');

    fromStub.withArgs('profiles').returns({
      select: () => ({
        eq: () => ({
          maybeSingle: async () => ({
            data: { account_type: 'partner', is_partner: true },
            error: null,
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
    expect(res.body.newBadges).to.deep.equal([]);
    expect(res.body.allBadges).to.deep.equal([]);
  });

  it('POST /badges/check -> returns 500 when profile query fails', async () => {
    sinon.stub(supabase.auth, 'getUser').resolves({
      data: { user: { id: 'user-err' } },
      error: null,
    });

    const fromStub = sinon.stub(supabase, 'from');

    fromStub.withArgs('profiles').returns({
      select: () => ({
        eq: () => ({
          maybeSingle: async () => ({
            data: { account_type: null, is_partner: false },
            error: null,
          }),
          single: async () => ({ data: null, error: { message: 'Database error' } }),
        }),
      }),
    });

    const res = await request(app)
      .post('/badges/check')
      .set('Authorization', 'Bearer test-token');

    expect(res.status).to.equal(500);
    expect(res.body).to.have.property('error');
  });
});
