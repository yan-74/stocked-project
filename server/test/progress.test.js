import * as chai from 'chai';
import sinon from 'sinon';
import request from 'supertest';
import express from 'express';

import progressRouter from '../routes/progress.mjs';
import supabase from '../config/supabase.mjs';
import { streakService } from '../services/streak.mjs';

const expect = chai.expect;

describe('Progress routes', () => {
  let app;

  before(() => {
    app = express();
    app.use(express.json());
    app.use('/progress', progressRouter);
  });

  afterEach(() => sinon.restore());

  it('should return 401 when Authorization header is missing', async () => {
    const res = await request(app).get('/progress/course/1');
    expect(res.status).to.equal(401);
    expect(res.body).to.have.property('error');
  });

  it('GET /course/:courseId -> returns computed progress', async () => {
    // stub auth to return a user
    sinon.stub(supabase.auth, 'getUser').resolves({ data: { user: { id: 'user-1' } }, error: null });

    const fromStub = sinon.stub(supabase, 'from');

    // lessons result
    fromStub.onCall(0).returns({
      select: () => ({
        eq: async () => ({ data: [{ id: 10, title: 'Intro' }], error: null }),
      }),
    });

    // exercises for lesson 10
    fromStub.onCall(1).returns({
      select: () => ({
        in: async () => ({ data: [ { id: 100, lesson_id: 10 }, { id: 101, lesson_id: 10 } ], error: null }),
      }),
    });

    // users_exercises progress (only exercise 100 completed)
    fromStub.onCall(2).returns({
      select: () => ({
        eq: () => ({
          in: async () => ({ data: [ { exercise_id: 100, progress: 1 } ], error: null }),
        }),
      }),
    });

    const res = await request(app)
      .get('/progress/course/7')
      .set('Authorization', 'Bearer test-token');

    expect(res.status).to.equal(200);
    expect(res.body).to.have.property('progress');
    const p = res.body.progress;
    expect(p).to.have.property('course_id', 7);
    expect(p).to.have.property('total_exercises', 2);
    expect(p).to.have.property('completed_exercises', 1);
    expect(p).to.have.property('progress_pct', 50);
    expect(p.lessons).to.be.an('array').that.has.length(1);
    expect(p.lessons[0]).to.have.property('progress_pct', 50);
  });

  it('GET /course/:courseId -> uses visit-based strategy for course 1', async () => {
    sinon.stub(supabase.auth, 'getUser').resolves({ data: { user: { id: 'user-1' } }, error: null });

    const fromStub = sinon.stub(supabase, 'from');

    fromStub.onCall(0).returns({
      select: () => ({
        eq: async () => ({ data: [{ id: 11, title: 'Lesson 1' }], error: null }),
      }),
    });

    fromStub.onCall(1).returns({
      select: () => ({
        eq: () => ({
          in: async () => ({ data: [{ lesson_id: 11 }], error: null }),
        }),
      }),
    });

    const res = await request(app)
      .get('/progress/course/1')
      .set('Authorization', 'Bearer test-token');

    expect(res.status).to.equal(200);
    expect(res.body.progress).to.include({
      course_id: 1,
      total_exercises: 1,
      completed_exercises: 1,
      progress_pct: 100,
    });
    expect(res.body.progress.lessons[0]).to.have.property('visited', true);
    expect(fromStub.callCount).to.equal(2);
  });

  it('GET /course/:courseId -> visit-based course returns zero progress when no lessons exist', async () => {
    sinon.stub(supabase.auth, 'getUser').resolves({ data: { user: { id: 'user-1' } }, error: null });

    const fromStub = sinon.stub(supabase, 'from');
    fromStub.callsFake((table) => {
      expect(table).to.equal('lessons');
      return {
        select: () => ({
          eq: async () => ({ data: [], error: null }),
        }),
      };
    });

    const res = await request(app)
      .get('/progress/course/1')
      .set('Authorization', 'Bearer test-token');

    expect(res.status).to.equal(200);
    expect(res.body.progress).to.deep.equal({
      course_id: 1,
      total_exercises: 0,
      completed_exercises: 0,
      progress_pct: 0,
      lessons: [],
    });
    expect(fromStub.calledOnce).to.equal(true);
  });

  it('GET /course/:courseId -> uses hybrid strategy for course 2', async () => {
    sinon.stub(supabase.auth, 'getUser').resolves({ data: { user: { id: 'user-1' } }, error: null });

    const fromStub = sinon.stub(supabase, 'from');

    fromStub.onCall(0).returns({
      select: () => ({
        eq: async () => ({
          data: [
            { id: 21, title: 'Equilibrium' },
            { id: 22, title: 'Liquidity' },
          ],
          error: null,
        }),
      }),
    });

    fromStub.onCall(1).returns({
      select: () => ({
        in: async () => ({ data: [{ id: 220, lesson_id: 22 }], error: null }),
      }),
    });

    fromStub.onCall(2).returns({
      select: () => ({
        eq: () => ({
          in: async () => ({ data: [{ exercise_id: 220, progress: 1 }], error: null }),
        }),
      }),
    });

    fromStub.onCall(3).returns({
      select: () => ({
        eq: () => ({
          in: async () => ({ data: [{ lesson_id: 21 }], error: null }),
        }),
      }),
    });

    const res = await request(app)
      .get('/progress/course/2')
      .set('Authorization', 'Bearer test-token');

    expect(res.status).to.equal(200);
    expect(res.body.progress).to.include({
      course_id: 2,
      total_exercises: 2,
      completed_exercises: 2,
      progress_pct: 100,
    });
    const equilibrium = res.body.progress.lessons.find((lesson) => lesson.title === 'Equilibrium');
    expect(equilibrium).to.have.property('visited', true);
  });

  it('GET /course/:courseId -> hybrid course returns zero progress when no lessons exist', async () => {
    sinon.stub(supabase.auth, 'getUser').resolves({ data: { user: { id: 'user-1' } }, error: null });

    const fromStub = sinon.stub(supabase, 'from');
    fromStub.callsFake((table) => {
      expect(table).to.equal('lessons');
      return {
        select: () => ({
          eq: async () => ({ data: [], error: null }),
        }),
      };
    });

    const res = await request(app)
      .get('/progress/course/2')
      .set('Authorization', 'Bearer test-token');

    expect(res.status).to.equal(200);
    expect(res.body.progress).to.deep.equal({
      course_id: 2,
      total_exercises: 0,
      completed_exercises: 0,
      progress_pct: 0,
      lessons: [],
    });
  });

  it('GET /course/:courseId -> returns 500 when course lessons query fails', async () => {
    sinon.stub(supabase.auth, 'getUser').resolves({ data: { user: { id: 'user-1' } }, error: null });
    const consoleErrorStub = sinon.stub(console, 'error');

    const fromStub = sinon.stub(supabase, 'from');
    fromStub.callsFake((table) => {
      expect(table).to.equal('lessons');
      return {
        select: () => ({
          eq: async () => ({ data: null, error: new Error('lessons query failed') }),
        }),
      };
    });

    const res = await request(app)
      .get('/progress/course/2')
      .set('Authorization', 'Bearer test-token');

    expect(res.status).to.equal(500);
    expect(res.body).to.have.property('error', 'Failed to fetch course progress');
    expect(consoleErrorStub.called).to.equal(true);
  });

  it('GET /course/:courseId -> exercise-based course returns zero progress when no lessons exist', async () => {
    sinon.stub(supabase.auth, 'getUser').resolves({ data: { user: { id: 'user-1' } }, error: null });

    const fromStub = sinon.stub(supabase, 'from');
    fromStub.callsFake((table) => {
      expect(table).to.equal('lessons');
      return {
        select: () => ({
          eq: async () => ({ data: [], error: null }),
        }),
      };
    });

    const res = await request(app)
      .get('/progress/course/7')
      .set('Authorization', 'Bearer test-token');

    expect(res.status).to.equal(200);
    expect(res.body.progress).to.deep.equal({
      course_id: 7,
      total_exercises: 0,
      completed_exercises: 0,
      progress_pct: 0,
      lessons: [],
    });
    expect(fromStub.calledOnce).to.equal(true);
  });

  it('GET /exercise/:exerciseId -> returns user exercise progress', async () => {
    sinon.stub(supabase.auth, 'getUser').resolves({ data: { user: { id: 'user-1' } }, error: null });

    const fromStub = sinon.stub(supabase, 'from');
    fromStub.callsFake((table) => {
      expect(table).to.equal('users_exercises');
      return {
        select: () => ({
          eq: () => ({
            eq: () => ({
              single: async () => ({ data: { progress: 2 }, error: null }),
            }),
          }),
        }),
      };
    });

    const res = await request(app)
      .get('/progress/exercise/100')
      .set('Authorization', 'Bearer test-token');

    expect(res.status).to.equal(200);
    expect(res.body).to.have.property('progress', 2);
  });

  it('POST /exercise/:exerciseId -> upserts progress', async () => {
    sinon.stub(supabase.auth, 'getUser').resolves({ data: { user: { id: 'user-1' } }, error: null });
    const streakStub = sinon.stub(streakService, 'recordUserActivity').resolves();

    const fromStub = sinon.stub(supabase, 'from');
    fromStub.callsFake((table) => {
      if (table === 'exercises') {
        return {
          select: () => ({
            eq: () => ({
              maybeSingle: async () => ({ data: { id: '100', lesson_id: '1-2' }, error: null }),
            }),
          }),
        };
      }

      if (table === 'lessons') {
        return {
          select: () => ({
            eq: () => ({
              maybeSingle: async () => ({ data: { id: '1-2', course_id: 7 }, error: null }),
            }),
          }),
        };
      }

      if (table === 'courses') {
        return {
          select: () => ({
            eq: () => ({
              maybeSingle: async () => ({ data: { id: 7, source: 'official', created_by: null }, error: null }),
            }),
          }),
        };
      }

      if (table === 'users_exercises') {
        return {
          upsert: async () => ({ data: null, error: null }),
        };
      }

      throw new Error(`Unexpected table ${table}`);
    });

    const res = await request(app)
      .post('/progress/exercise/100')
      .set('Authorization', 'Bearer test-token')
      .send({ progress: 3 });

    expect(res.status).to.equal(200);
    expect(res.body).to.have.property('message', 'Exercise progress updated');
    expect(streakStub.calledOnceWithExactly('user-1', 'lesson')).to.equal(true);
  });

  it('POST /course/:courseId -> upserts course progress', async () => {
    sinon.stub(supabase.auth, 'getUser').resolves({ data: { user: { id: 'user-1' } }, error: null });

    const fromStub = sinon.stub(supabase, 'from');
    fromStub.callsFake((table) => {
      if (table === 'courses') {
        return {
          select: () => ({
            eq: () => ({
              maybeSingle: async () => ({ data: { id: 7, source: 'official', created_by: null }, error: null }),
            }),
          }),
        };
      }

      if (table === 'users_courses') {
        return {
          upsert: async () => ({ data: null, error: null }),
        };
      }

      throw new Error(`Unexpected table ${table}`);
    });

    const res = await request(app)
      .post('/progress/course/7')
      .set('Authorization', 'Bearer test-token')
      .send({ progress: 88 });

    expect(res.status).to.equal(200);
    expect(res.body).to.have.property('message', 'Course progress updated');
  });

  it('POST /course/:courseId -> returns 403 when partner course access is not approved', async () => {
    sinon.stub(supabase.auth, 'getUser').resolves({ data: { user: { id: 'user-1' } }, error: null });

    const fromStub = sinon.stub(supabase, 'from');
    fromStub.callsFake((table) => {
      if (table === 'courses') {
        return {
          select: () => ({
            eq: () => ({
              maybeSingle: async () => ({
                data: { id: 9, source: 'community', created_by: 'partner-1' },
                error: null,
              }),
            }),
          }),
        };
      }

      if (table === 'profiles') {
        return {
          select: () => ({
            eq: () => ({
              maybeSingle: async () => ({
                data: { id: 'partner-1', account_type: 'partner', is_partner: true },
                error: null,
              }),
            }),
          }),
        };
      }

      if (table === 'course_access_requests') {
        return {
          select: () => ({
            eq: () => ({
              eq: () => ({
                maybeSingle: async () => ({ data: { status: 'requested' }, error: null }),
              }),
            }),
          }),
        };
      }

      if (table === 'users_courses') {
        return {
          upsert: async () => ({ data: null, error: null }),
        };
      }

      throw new Error(`Unexpected table ${table}`);
    });

    const res = await request(app)
      .post('/progress/course/9')
      .set('Authorization', 'Bearer test-token')
      .send({ progress: 88 });

    expect(res.status).to.equal(403);
    expect(res.body).to.deep.equal({ error: 'Access request must be approved before updating progress for this course' });
  });

  it('POST /course/:courseId -> bypasses partner access enforcement when feature flag is disabled', async () => {
    const previousFlag = process.env.ENABLE_PARTNER_COURSE_ACCESS;
    process.env.ENABLE_PARTNER_COURSE_ACCESS = 'false';

    try {
      sinon.stub(supabase.auth, 'getUser').resolves({ data: { user: { id: 'user-1' } }, error: null });

      const fromStub = sinon.stub(supabase, 'from');
      fromStub.callsFake((table) => {
        if (table === 'users_courses') {
          return {
            upsert: async () => ({ data: [null], error: null }),
          };
        }

        throw new Error(`Unexpected table ${table}`);
      });

      const res = await request(app)
        .post('/progress/course/9')
        .set('Authorization', 'Bearer test-token')
        .send({ progress: 88 });

      expect(res.status).to.equal(200);
      expect(res.body.message).to.equal('Course progress updated');
    } finally {
      if (typeof previousFlag === 'undefined') {
        delete process.env.ENABLE_PARTNER_COURSE_ACCESS;
      } else {
        process.env.ENABLE_PARTNER_COURSE_ACCESS = previousFlag;
      }
    }
  });

  it('GET /courses -> returns progress for all courses', async () => {
    // Stub auth to return a user
    sinon.stub(supabase.auth, 'getUser').resolves({ data: { user: { id: 'user-1' } }, error: null });

    const fromStub = sinon.stub(supabase, 'from');

    // Stub courses result
    fromStub.withArgs('courses').returns({
      select: async () => ({ data: [{ id: 1 }, { id: 2 }], error: null }),
    });

    // Stub lessons for courses
    fromStub.withArgs('lessons').returns({
      select: () => ({
        eq: async (column, value) => {
          if (column === 'course_id' && value === 1) {
            return { data: [{ id: 10, title: 'Lesson 1' }], error: null };
          } else if (column === 'course_id' && value === 2) {
            return { data: [{ id: 20, title: 'Lesson 2' }], error: null };
          }
          return { data: [], error: null };
        },
      }),
    });

    // Stub exercises for lessons
    fromStub.withArgs('exercises').returns({
      select: () => ({
        in: async (column, values) => {
          if (column === 'lesson_id' && values.includes(10)) {
            return {
              data: [
                { id: 100, lesson_id: 10 },
                { id: 101, lesson_id: 10 },
              ],
              error: null,
            };
          } else if (column === 'lesson_id' && values.includes(20)) {
            return {
              data: [
                { id: 200, lesson_id: 20 },
              ],
              error: null,
            };
          }
          return { data: [], error: null };
        },
      }),
    });

    // Stub user progress for exercises
    fromStub.withArgs('users_exercises').returns({
      select: () => ({
        eq: () => ({
          in: async (column, values) => {
            if (column === 'exercise_id' && values.includes(100)) {
              return {
                data: [
                  { exercise_id: 100, progress: 1 },
                ],
                error: null,
              };
            } else if (column === 'exercise_id' && values.includes(200)) {
              return {
                data: [
                  { exercise_id: 200, progress: 1 },
                ],
                error: null,
              };
            }
            return { data: [], error: null };
          },
        }),
      }),
    });

    // Stub users_lessons (for visit-based tracking)
    fromStub.withArgs('users_lessons').returns({
      select: () => ({
        eq: () => ({
          in: async (column, values) => {
            // Return visited lesson for course 1
            if (column === 'lesson_id' && values.includes(10)) {
              return {
                data: [{ lesson_id: 10 }],
                error: null,
              };
            }
            return { data: [], error: null };
          },
        }),
      }),
    });

    const res = await request(app)
      .get('/progress/courses')
      .set('Authorization', 'Bearer test-token');

    expect(res.status).to.equal(200);
    expect(res.body).to.have.property('progress');
    const progress = res.body.progress;
    expect(progress).to.be.an('array').that.has.length(2);

    // Check progress for the first course (visit-based tracking)
    // Course 1 tracks by lesson visits, so 1 lesson visited = 100%
    expect(progress[0]).to.have.property('course_id', 1);
    expect(progress[0]).to.have.property('total_exercises', 1);
    expect(progress[0]).to.have.property('completed_exercises', 1);
    expect(progress[0]).to.have.property('progress_pct', 100);

    // Check progress for the second course (hybrid or exercise-based tracking)
    expect(progress[1]).to.have.property('course_id', 2);
    expect(progress[1]).to.have.property('total_exercises', 1);
    expect(progress[1]).to.have.property('completed_exercises', 1);
    expect(progress[1]).to.have.property('progress_pct', 100);
  });

  it('GET /courses -> returns 500 when courses query fails', async () => {
    sinon.stub(supabase.auth, 'getUser').resolves({ data: { user: { id: 'user-1' } }, error: null });
    const consoleErrorStub = sinon.stub(console, 'error');

    const fromStub = sinon.stub(supabase, 'from');
    fromStub.withArgs('courses').returns({
      select: async () => ({ data: null, error: new Error('courses query failed') }),
    });

    const res = await request(app)
      .get('/progress/courses')
      .set('Authorization', 'Bearer test-token');

    expect(res.status).to.equal(500);
    expect(res.body).to.have.property('error', 'Failed to fetch progress for all courses');
    expect(consoleErrorStub.called).to.equal(true);
  });

  it('GET /courses -> uses exercise-based fallback for non-1/2 course ids', async () => {
    sinon.stub(supabase.auth, 'getUser').resolves({ data: { user: { id: 'user-1' } }, error: null });

    const fromStub = sinon.stub(supabase, 'from');

    fromStub.withArgs('courses').returns({
      select: async () => ({ data: [{ id: 3 }], error: null }),
    });

    fromStub.withArgs('lessons').returns({
      select: () => ({
        eq: async () => ({ data: [{ id: 31, title: 'Advanced Lesson' }], error: null }),
      }),
    });

    fromStub.withArgs('exercises').returns({
      select: () => ({
        in: async () => ({ data: [{ id: 310, lesson_id: 31 }], error: null }),
      }),
    });

    fromStub.withArgs('users_exercises').returns({
      select: () => ({
        eq: () => ({
          in: async () => ({ data: [{ exercise_id: 310, progress: 1 }], error: null }),
        }),
      }),
    });

    const res = await request(app)
      .get('/progress/courses')
      .set('Authorization', 'Bearer test-token');

    expect(res.status).to.equal(200);
    expect(res.body.progress).to.be.an('array').with.length(1);
    expect(res.body.progress[0]).to.include({
      course_id: 3,
      total_exercises: 1,
      completed_exercises: 1,
      progress_pct: 100,
    });
  });

  it('GET /exercise/:exerciseId -> 400 when query returns error', async () => {
    sinon.stub(supabase.auth, 'getUser').resolves({ data: { user: { id: 'user-1' } }, error: null });

    const fromStub = sinon.stub(supabase, 'from');
    fromStub.callsFake((table) => {
      expect(table).to.equal('users_exercises');
      return {
        select: () => ({
          eq: () => ({
            eq: () => ({
              single: async () => ({ data: null, error: { message: 'progress lookup failed' } }),
            }),
          }),
        }),
      };
    });

    const res = await request(app)
      .get('/progress/exercise/100')
      .set('Authorization', 'Bearer test-token');

    expect(res.status).to.equal(400);
    expect(res.body).to.have.property('error', 'progress lookup failed');
  });

  it('GET /exercise/:exerciseId -> 500 when query throws', async () => {
    sinon.stub(supabase.auth, 'getUser').resolves({ data: { user: { id: 'user-1' } }, error: null });

    const fromStub = sinon.stub(supabase, 'from');
    fromStub.callsFake((table) => {
      expect(table).to.equal('users_exercises');
      return {
        select: () => ({
          eq: () => ({
            eq: () => ({
              single: async () => {
                throw new Error('users_exercises exploded');
              },
            }),
          }),
        }),
      };
    });

    const res = await request(app)
      .get('/progress/exercise/100')
      .set('Authorization', 'Bearer test-token');

    expect(res.status).to.equal(500);
    expect(res.body).to.have.property('error', 'Failed to fetch exercise progress');
  });

  it('POST /exercise/:exerciseId -> 400 when upsert returns error', async () => {
    sinon.stub(supabase.auth, 'getUser').resolves({ data: { user: { id: 'user-1' } }, error: null });
    const streakStub = sinon.stub(streakService, 'recordUserActivity').resolves();

    const fromStub = sinon.stub(supabase, 'from');
    fromStub.callsFake((table) => {
      if (table === 'exercises') {
        return {
          select: () => ({
            eq: () => ({
              maybeSingle: async () => ({ data: { id: '100', lesson_id: '1-2' }, error: null }),
            }),
          }),
        };
      }

      if (table === 'lessons') {
        return {
          select: () => ({
            eq: () => ({
              maybeSingle: async () => ({ data: { id: '1-2', course_id: 7 }, error: null }),
            }),
          }),
        };
      }

      if (table === 'courses') {
        return {
          select: () => ({
            eq: () => ({
              maybeSingle: async () => ({ data: { id: 7, source: 'official', created_by: null }, error: null }),
            }),
          }),
        };
      }

      if (table === 'users_exercises') {
        return {
          upsert: async () => ({ data: null, error: { message: 'upsert failed' } }),
        };
      }

      throw new Error(`Unexpected table ${table}`);
    });

    const res = await request(app)
      .post('/progress/exercise/100')
      .set('Authorization', 'Bearer test-token')
      .send({ progress: 2 });

    expect(res.status).to.equal(400);
    expect(res.body).to.have.property('error', 'upsert failed');
    expect(streakStub.called).to.equal(false);
  });

  it('POST /exercise/:exerciseId -> returns 403 when partner course access is not approved', async () => {
    sinon.stub(supabase.auth, 'getUser').resolves({ data: { user: { id: 'user-1' } }, error: null });

    const fromStub = sinon.stub(supabase, 'from');
    fromStub.callsFake((table) => {
      if (table === 'exercises') {
        return {
          select: () => ({
            eq: () => ({
              maybeSingle: async () => ({ data: { id: '100', lesson_id: '9-1' }, error: null }),
            }),
          }),
        };
      }

      if (table === 'lessons') {
        return {
          select: () => ({
            eq: () => ({
              maybeSingle: async () => ({ data: { id: '9-1', course_id: 9 }, error: null }),
            }),
          }),
        };
      }

      if (table === 'courses') {
        return {
          select: () => ({
            eq: () => ({
              maybeSingle: async () => ({
                data: { id: 9, source: 'community', created_by: 'partner-1' },
                error: null,
              }),
            }),
          }),
        };
      }

      if (table === 'profiles') {
        return {
          select: () => ({
            eq: () => ({
              maybeSingle: async () => ({
                data: { id: 'partner-1', account_type: 'partner', is_partner: true },
                error: null,
              }),
            }),
          }),
        };
      }

      if (table === 'course_access_requests') {
        return {
          select: () => ({
            eq: () => ({
              eq: () => ({
                maybeSingle: async () => ({ data: null, error: null }),
              }),
            }),
          }),
        };
      }

      if (table === 'users_exercises') {
        return {
          upsert: async () => ({ data: null, error: null }),
        };
      }

      throw new Error(`Unexpected table ${table}`);
    });

    const res = await request(app)
      .post('/progress/exercise/100')
      .set('Authorization', 'Bearer test-token')
      .send({ progress: 1 });

    expect(res.status).to.equal(403);
    expect(res.body).to.deep.equal({ error: 'Access request must be approved before updating progress for this course' });
  });

  it('POST /exercise/:exerciseId -> 500 when upsert throws', async () => {
    sinon.stub(supabase.auth, 'getUser').resolves({ data: { user: { id: 'user-1' } }, error: null });

    const fromStub = sinon.stub(supabase, 'from');
    fromStub.callsFake((table) => {
      expect(table).to.equal('users_exercises');
      return {
        upsert: async () => {
          throw new Error('upsert exploded');
        },
      };
    });

    const res = await request(app)
      .post('/progress/exercise/100')
      .set('Authorization', 'Bearer test-token')
      .send({ progress: 2 });

    expect(res.status).to.equal(500);
    expect(res.body).to.have.property('error', 'Failed to update exercise progress');
  });

  it('POST /course/:courseId -> 400 when upsert returns error', async () => {
    sinon.stub(supabase.auth, 'getUser').resolves({ data: { user: { id: 'user-1' } }, error: null });

    const fromStub = sinon.stub(supabase, 'from');
    fromStub.callsFake((table) => {
      if (table === 'courses') {
        return {
          select: () => ({
            eq: () => ({
              maybeSingle: async () => ({ data: { id: 7, source: 'official', created_by: null }, error: null }),
            }),
          }),
        };
      }

      if (table === 'users_courses') {
        return {
          upsert: async () => ({ data: null, error: { message: 'course upsert failed' } }),
        };
      }

      throw new Error(`Unexpected table ${table}`);
    });

    const res = await request(app)
      .post('/progress/course/7')
      .set('Authorization', 'Bearer test-token')
      .send({ progress: 50 });

    expect(res.status).to.equal(400);
    expect(res.body).to.have.property('error', 'course upsert failed');
  });

  it('POST /course/:courseId -> 500 when upsert throws', async () => {
    sinon.stub(supabase.auth, 'getUser').resolves({ data: { user: { id: 'user-1' } }, error: null });

    const fromStub = sinon.stub(supabase, 'from');
    fromStub.callsFake((table) => {
      expect(table).to.equal('users_courses');
      return {
        upsert: async () => {
          throw new Error('course upsert exploded');
        },
      };
    });

    const res = await request(app)
      .post('/progress/course/7')
      .set('Authorization', 'Bearer test-token')
      .send({ progress: 50 });

    expect(res.status).to.equal(500);
    expect(res.body).to.have.property('error', 'Failed to update course progress');
  });

  it('POST /lesson/:lessonId/visit -> records lesson activity without blocking the response', async () => {
    sinon.stub(supabase.auth, 'getUser').resolves({ data: { user: { id: 'user-1' } }, error: null });
    const streakStub = sinon.stub(streakService, 'recordUserActivity').rejects(new Error('streak write failed'));
    const consoleErrorStub = sinon.stub(console, 'error');

    const fromStub = sinon.stub(supabase, 'from');
    fromStub.callsFake((table) => {
      if (table === 'lessons') {
        return {
          select: () => ({
            eq: () => ({
              maybeSingle: async () => ({ data: { id: '1-2', course_id: 7 }, error: null }),
            }),
          }),
        };
      }

      if (table === 'courses') {
        return {
          select: () => ({
            eq: () => ({
              maybeSingle: async () => ({ data: { id: 7, source: 'official', created_by: null }, error: null }),
            }),
          }),
        };
      }

      if (table === 'users_lessons') {
        return {
          upsert: async () => ({ data: null, error: null })
        };
      }

      throw new Error(`Unexpected table ${table}`);
    });

    const res = await request(app)
      .post('/progress/lesson/1-2/visit')
      .set('Authorization', 'Bearer test-token');

    await Promise.resolve();

    expect(res.status).to.equal(200);
    expect(res.body).to.have.property('message', 'Lesson marked as visited');
    expect(streakStub.calledOnceWithExactly('user-1', 'lesson')).to.equal(true);
    expect(consoleErrorStub.called).to.equal(true);
  });

  it('POST /lesson/:lessonId/visit -> 400 when upsert returns an error', async () => {
    sinon.stub(supabase.auth, 'getUser').resolves({ data: { user: { id: 'user-1' } }, error: null });

    const fromStub = sinon.stub(supabase, 'from');
    fromStub.callsFake((table) => {
      if (table === 'lessons') {
        return {
          select: () => ({
            eq: () => ({
              maybeSingle: async () => ({ data: { id: '1-2', course_id: 7 }, error: null }),
            }),
          }),
        };
      }

      if (table === 'courses') {
        return {
          select: () => ({
            eq: () => ({
              maybeSingle: async () => ({ data: { id: 7, source: 'official', created_by: null }, error: null }),
            }),
          }),
        };
      }

      if (table === 'users_lessons') {
        return {
          upsert: async () => ({ data: null, error: { message: 'upsert failed' } })
        };
      }

      throw new Error(`Unexpected table ${table}`);
    });

    const res = await request(app)
      .post('/progress/lesson/1-2/visit')
      .set('Authorization', 'Bearer test-token');

    expect(res.status).to.equal(400);
    expect(res.body).to.have.property('error', 'upsert failed');
  });

  it('POST /lesson/:lessonId/visit -> 500 when upsert throws', async () => {
    sinon.stub(supabase.auth, 'getUser').resolves({ data: { user: { id: 'user-1' } }, error: null });
    const consoleErrorStub = sinon.stub(console, 'error');

    const fromStub = sinon.stub(supabase, 'from');
    fromStub.callsFake((table) => {
      expect(table).to.equal('users_lessons');
      return {
        upsert: async () => {
          throw new Error('db exploded');
        }
      };
    });

    const res = await request(app)
      .post('/progress/lesson/1-2/visit')
      .set('Authorization', 'Bearer test-token');

    expect(res.status).to.equal(500);
    expect(res.body).to.have.property('error', 'Failed to mark lesson as visited');
    expect(consoleErrorStub.called).to.equal(true);
  });

  it('POST /reset -> 401 when authenticated user has no id', async () => {
    sinon.stub(supabase.auth, 'getUser').resolves({ data: { user: { id: '' } }, error: null });

    const fromStub = sinon.stub(supabase, 'from');

    const res = await request(app)
      .post('/progress/reset')
      .set('Authorization', 'Bearer test-token');

    expect(res.status).to.equal(401);
    expect(res.body).to.have.property('error', 'Unauthorized');
    expect(fromStub.called).to.equal(false);
  });

  it('POST /reset -> 200 and clears user progress + resets badges', async () => {
    sinon.stub(supabase.auth, 'getUser').resolves({ data: { user: { id: 'user-1' } }, error: null });

    const fromStub = sinon.stub(supabase, 'from');

    fromStub.withArgs('users_exercises').returns({
      delete: () => ({
        eq: async () => ({ error: null }),
      }),
    });

    fromStub.withArgs('users_lessons').returns({
      delete: () => ({
        eq: async () => ({ error: null }),
      }),
    });

    fromStub.withArgs('users_courses').returns({
      delete: () => ({
        eq: async () => ({ error: null }),
      }),
    });

    fromStub.withArgs('profiles').returns({
      update: (payload) => {
        expect(payload).to.deep.equal({ badges: [] });
        return {
          eq: async () => ({ error: null }),
        };
      },
    });

    const res = await request(app)
      .post('/progress/reset')
      .set('Authorization', 'Bearer test-token');

    expect(res.status).to.equal(200);
    expect(res.body).to.have.property('message', 'All progress reset successfully');
  });

  it('POST /reset -> 500 when deleting exercise progress fails', async () => {
    sinon.stub(supabase.auth, 'getUser').resolves({ data: { user: { id: 'user-1' } }, error: null });
    const consoleErrorStub = sinon.stub(console, 'error');

    const fromStub = sinon.stub(supabase, 'from');
    fromStub.withArgs('users_exercises').returns({
      delete: () => ({
        eq: async () => ({ error: new Error('exercise delete failed') }),
      }),
    });

    const res = await request(app)
      .post('/progress/reset')
      .set('Authorization', 'Bearer test-token');

    expect(res.status).to.equal(500);
    expect(res.body).to.have.property('error', 'Failed to reset progress');
    expect(consoleErrorStub.called).to.equal(true);
  });

  it('POST /reset -> 500 when deleting lesson visits fails', async () => {
    sinon.stub(supabase.auth, 'getUser').resolves({ data: { user: { id: 'user-1' } }, error: null });

    const fromStub = sinon.stub(supabase, 'from');
    fromStub.withArgs('users_exercises').returns({
      delete: () => ({
        eq: async () => ({ error: null }),
      }),
    });

    fromStub.withArgs('users_lessons').returns({
      delete: () => ({
        eq: async () => ({ error: new Error('lesson delete failed') }),
      }),
    });

    const res = await request(app)
      .post('/progress/reset')
      .set('Authorization', 'Bearer test-token');

    expect(res.status).to.equal(500);
    expect(res.body).to.have.property('error', 'Failed to reset progress');
  });

  it('POST /reset -> 500 when resetting badges fails', async () => {
    sinon.stub(supabase.auth, 'getUser').resolves({ data: { user: { id: 'user-1' } }, error: null });

    const fromStub = sinon.stub(supabase, 'from');
    fromStub.withArgs('users_exercises').returns({
      delete: () => ({
        eq: async () => ({ error: null }),
      }),
    });

    fromStub.withArgs('users_lessons').returns({
      delete: () => ({
        eq: async () => ({ error: null }),
      }),
    });

    fromStub.withArgs('users_courses').returns({
      delete: () => ({
        eq: async () => ({ error: null }),
      }),
    });

    fromStub.withArgs('profiles').returns({
      update: () => ({
        eq: async () => ({ error: new Error('badge reset failed') }),
      }),
    });

    const res = await request(app)
      .post('/progress/reset')
      .set('Authorization', 'Bearer test-token');

    expect(res.status).to.equal(500);
    expect(res.body).to.have.property('error', 'Failed to reset progress');
  });
});
