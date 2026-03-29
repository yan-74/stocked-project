import * as chai from 'chai';
import sinon from 'sinon';
import request from 'supertest';
import express from 'express';

import courseAccessRouter from '../routes/course-access.mjs';
import supabase from '../config/supabase.mjs';

const expect = chai.expect;

describe('Course access routes', () => {
  let app;

  before(() => {
    app = express();
    app.use(express.json());
    app.use('/course-access', courseAccessRouter);
  });

  afterEach(() => {
    sinon.restore();
  });

  it('returns 401 when Authorization header is missing', async () => {
    const res = await request(app).post('/course-access/1/request');

    expect(res.status).to.equal(401);
    expect(res.body).to.deep.equal({ error: 'Missing or invalid Authorization header' });
  });

  it('POST /:courseId/request returns 400 for invalid courseId', async () => {
    sinon.stub(supabase.auth, 'getUser').resolves({ data: { user: { id: 'learner-1' } }, error: null });
    const fromStub = sinon.stub(supabase, 'from');

    const res = await request(app)
      .post('/course-access/not-a-number/request')
      .set('Authorization', 'Bearer token-1');

    expect(res.status).to.equal(400);
    expect(res.body).to.deep.equal({ error: 'Invalid courseId' });
    expect(fromStub.called).to.equal(false);
  });

  it('POST /:courseId/request upserts a learner access request', async () => {
    sinon.stub(supabase.auth, 'getUser').resolves({ data: { user: { id: 'learner-1' } }, error: null });

    const courseMaybeSingle = sinon.stub().resolves({
      data: {
        id: 7,
        title: 'Partner Course',
        source: 'community',
        created_by: 'partner-1',
      },
      error: null,
    });
    const courseEq = sinon.stub().withArgs('id', 7).returns({ maybeSingle: courseMaybeSingle });

    const profileMaybeSingle = sinon.stub().resolves({
      data: {
        id: 'partner-1',
        account_type: 'partner',
        is_partner: true,
      },
      error: null,
    });
    const profileEq = sinon.stub().withArgs('id', 'partner-1').returns({ maybeSingle: profileMaybeSingle });

    const upsertStub = sinon.stub().callsFake((payload) => {
      expect(payload).to.include({
        course_id: 7,
        learner_id: 'learner-1',
        partner_id: 'partner-1',
        status: 'requested',
      });
      return {
        select: sinon.stub().returns({
          single: sinon.stub().resolves({
            data: {
              id: 101,
              course_id: 7,
              learner_id: 'learner-1',
              partner_id: 'partner-1',
              status: 'requested',
            },
            error: null,
          }),
        }),
      };
    });

    const fromStub = sinon.stub(supabase, 'from');
    fromStub.withArgs('courses').returns({
      select: sinon.stub().withArgs('id, title, source, created_by').returns({ eq: courseEq }),
    });
    fromStub.withArgs('profiles').returns({
      select: sinon.stub().withArgs('id, account_type, is_partner').returns({ eq: profileEq }),
    });
    fromStub.withArgs('course_access_requests').returns({ upsert: upsertStub });

    const res = await request(app)
      .post('/course-access/7/request')
      .set('Authorization', 'Bearer token-1');

    expect(res.status).to.equal(200);
    expect(res.body.request).to.include({
      id: 101,
      course_id: 7,
      learner_id: 'learner-1',
      status: 'requested',
    });
  });

  it('GET /my-requests returns empty requests when learner has none', async () => {
    sinon.stub(supabase.auth, 'getUser').resolves({ data: { user: { id: 'learner-1' } }, error: null });

    const fromStub = sinon.stub(supabase, 'from');
    fromStub.withArgs('course_access_requests').returns({
      select: sinon.stub().returns({
        eq: sinon.stub().withArgs('learner_id', 'learner-1').returns({
          order: sinon.stub().withArgs('updated_at', { ascending: false }).resolves({ data: [], error: null }),
        }),
      }),
    });

    const res = await request(app)
      .get('/course-access/my-requests')
      .set('Authorization', 'Bearer token-1');

    expect(res.status).to.equal(200);
    expect(res.body).to.deep.equal({ requests: [] });
  });

  it('GET /partner/courses/:courseId/requests returns 403 for non-partner user', async () => {
    sinon.stub(supabase.auth, 'getUser').resolves({
      data: { user: { id: 'regular-1', user_metadata: { account_type: 'regular', is_partner: false } } },
      error: null,
    });

    const profileMaybeSingle = sinon.stub().resolves({
      data: { account_type: 'regular', is_partner: false },
      error: null,
    });
    const profileEq = sinon.stub().withArgs('id', 'regular-1').returns({ maybeSingle: profileMaybeSingle });

    const fromStub = sinon.stub(supabase, 'from');
    fromStub.withArgs('profiles').returns({
      select: sinon.stub().withArgs('account_type, is_partner').returns({ eq: profileEq }),
    });

    const res = await request(app)
      .get('/course-access/partner/courses/7/requests')
      .set('Authorization', 'Bearer token-1');

    expect(res.status).to.equal(403);
    expect(res.body).to.deep.equal({ error: 'Partner account required' });
  });

  it('POST /:requestId/approve returns 200 and enrolls learner', async () => {
    sinon.stub(supabase.auth, 'getUser').resolves({
      data: { user: { id: 'partner-1', user_metadata: { account_type: 'partner', is_partner: true } } },
      error: null,
    });

    const selectSingleStub = sinon.stub().resolves({
      data: {
        id: 33,
        course_id: 7,
        learner_id: 'learner-1',
        partner_id: 'partner-1',
        status: 'requested',
      },
      error: null,
    });

    const updateSingleStub = sinon.stub().resolves({
      data: {
        id: 33,
        course_id: 7,
        learner_id: 'learner-1',
        partner_id: 'partner-1',
        status: 'approved',
      },
      error: null,
    });

    const updateStub = sinon.stub().returns({
      eq: sinon.stub().withArgs('id', 33).returns({
        select: sinon.stub().returns({ single: updateSingleStub }),
      }),
    });

    const enrollmentUpsertStub = sinon.stub().resolves({ error: null });

    const fromStub = sinon.stub(supabase, 'from');
    fromStub.withArgs('course_access_requests').onFirstCall().returns({
      select: sinon.stub().returns({
        eq: sinon.stub().withArgs('id', 33).returns({ maybeSingle: selectSingleStub }),
      }),
    });
    fromStub.withArgs('course_access_requests').onSecondCall().returns({ update: updateStub });
    fromStub.withArgs('users_courses').returns({ upsert: enrollmentUpsertStub });

    const res = await request(app)
      .post('/course-access/33/approve')
      .set('Authorization', 'Bearer token-1')
      .send({ note: 'Approved for this cohort' });

    expect(res.status).to.equal(200);
    expect(res.body.request).to.include({ id: 33, status: 'approved' });

    expect(enrollmentUpsertStub.calledOnce).to.equal(true);
    expect(enrollmentUpsertStub.firstCall.args[0]).to.deep.equal({
      user_id: 'learner-1',
      course_id: 7,
    });
  });

  it('POST /:requestId/approve returns 409 for invalid transition', async () => {
    sinon.stub(supabase.auth, 'getUser').resolves({
      data: { user: { id: 'partner-1', user_metadata: { account_type: 'partner', is_partner: true } } },
      error: null,
    });

    const selectSingleStub = sinon.stub().resolves({
      data: {
        id: 44,
        course_id: 9,
        learner_id: 'learner-2',
        partner_id: 'partner-1',
        status: 'denied',
      },
      error: null,
    });

    const fromStub = sinon.stub(supabase, 'from');
    fromStub.withArgs('course_access_requests').returns({
      select: sinon.stub().returns({
        eq: sinon.stub().withArgs('id', 44).returns({ maybeSingle: selectSingleStub }),
      }),
    });

    const res = await request(app)
      .post('/course-access/44/approve')
      .set('Authorization', 'Bearer token-1');

    expect(res.status).to.equal(409);
    expect(res.body.error).to.equal('Cannot transition request from denied to approved');
  });

  it('GET /partner/courses/:courseId/learners-progress returns learner progress snapshot', async () => {
    sinon.stub(supabase.auth, 'getUser').resolves({
      data: { user: { id: 'partner-1', user_metadata: { account_type: 'partner', is_partner: true } } },
      error: null,
    });

    const courseMaybeSingle = sinon.stub().resolves({
      data: { id: 7, title: 'Partner Course', source: 'community', created_by: 'partner-1' },
      error: null,
    });

    const requestsOrder = sinon.stub().resolves({
      data: [
        { learner_id: 'learner-1', status: 'approved', reviewed_at: '2026-01-01T00:00:00Z' },
        { learner_id: 'learner-2', status: 'requested', reviewed_at: null },
      ],
      error: null,
    });

    const profilesIn = sinon.stub().resolves({
      data: [
        { id: 'learner-1', username: 'L1', avatar_url: null },
        { id: 'learner-2', username: 'L2', avatar_url: null },
      ],
      error: null,
    });
    const ownerMaybeSingle = sinon.stub().resolves({
      data: { id: 'partner-1', account_type: 'partner', is_partner: true },
      error: null,
    });

    const lessonsEq = sinon.stub().resolves({
      data: [{ id: 'lesson-1' }, { id: 'lesson-2' }],
      error: null,
    });

    const exercisesIn = sinon.stub().resolves({
      data: [{ id: 'exercise-1' }, { id: 'exercise-2' }],
      error: null,
    });

    const usersExercisesInExercise = sinon.stub().resolves({
      data: [
        { user_id: 'learner-1', exercise_id: 'exercise-1', progress: 1 },
        { user_id: 'learner-1', exercise_id: 'exercise-2', progress: 1 },
        { user_id: 'learner-2', exercise_id: 'exercise-1', progress: 0 },
      ],
      error: null,
    });

    const fromStub = sinon.stub(supabase, 'from');
    fromStub.withArgs('courses').returns({
      select: sinon.stub().returns({
        eq: sinon.stub().withArgs('id', 7).returns({ maybeSingle: courseMaybeSingle }),
      }),
    });
    fromStub.withArgs('course_access_requests').returns({
      select: sinon.stub().withArgs('learner_id, status, reviewed_at').returns({
        eq: sinon.stub().withArgs('course_id', 7).returns({
          order: sinon.stub().withArgs('updated_at', { ascending: false }).callsFake(requestsOrder),
        }),
      }),
    });
    fromStub.withArgs('profiles').returns({
      select: sinon.stub().callsFake((fields) => {
        if (fields === 'id, account_type, is_partner') {
          return {
            eq: sinon.stub().withArgs('id', 'partner-1').returns({ maybeSingle: ownerMaybeSingle }),
          };
        }

        if (fields === 'id, username, avatar_url') {
          return {
            in: sinon.stub().withArgs('id', ['learner-1', 'learner-2']).callsFake(profilesIn),
          };
        }

        return undefined;
      }),
    });
    fromStub.withArgs('lessons').returns({
      select: sinon.stub().withArgs('id').returns({
        eq: sinon.stub().withArgs('course_id', 7).callsFake(lessonsEq),
      }),
    });
    fromStub.withArgs('exercises').returns({
      select: sinon.stub().withArgs('id, lesson_id').returns({
        in: sinon.stub().withArgs('lesson_id', ['lesson-1', 'lesson-2']).callsFake(exercisesIn),
      }),
    });
    fromStub.withArgs('users_exercises').returns({
      select: sinon.stub().withArgs('user_id, exercise_id, progress').returns({
        in: sinon.stub().withArgs('user_id', ['learner-1', 'learner-2']).returns({
          in: sinon.stub().withArgs('exercise_id', ['exercise-1', 'exercise-2']).callsFake(usersExercisesInExercise),
        }),
      }),
    });

    const res = await request(app)
      .get('/course-access/partner/courses/7/learners-progress')
      .set('Authorization', 'Bearer token-1');

    expect(res.status).to.equal(200);
    expect(res.body.course).to.deep.equal({ id: 7, title: 'Partner Course' });
    expect(res.body.totals).to.deep.equal({ requested: 1, approved: 1, denied: 0, revoked: 0 });
    expect(res.body.learners).to.have.length(2);
    expect(res.body.learners[0].progress).to.deep.equal({ completed_items: 2, total_items: 2, progress_pct: 100 });
  });

  it('GET /partner/courses/:courseId/learners-progress returns 403 when partner is not owner', async () => {
    sinon.stub(supabase.auth, 'getUser').resolves({
      data: { user: { id: 'partner-2', user_metadata: { account_type: 'partner', is_partner: true } } },
      error: null,
    });

    const courseMaybeSingle = sinon.stub().resolves({
      data: { id: 7, title: 'Partner Course', source: 'community', created_by: 'partner-1' },
      error: null,
    });
    const ownerMaybeSingle = sinon.stub().resolves({
      data: { id: 'partner-1', account_type: 'partner', is_partner: true },
      error: null,
    });

    const fromStub = sinon.stub(supabase, 'from');
    fromStub.withArgs('courses').returns({
      select: sinon.stub().returns({
        eq: sinon.stub().withArgs('id', 7).returns({ maybeSingle: courseMaybeSingle }),
      }),
    });
    fromStub.withArgs('profiles').returns({
      select: sinon.stub().withArgs('id, account_type, is_partner').returns({
        eq: sinon.stub().withArgs('id', 'partner-1').returns({ maybeSingle: ownerMaybeSingle }),
      }),
    });

    const res = await request(app)
      .get('/course-access/partner/courses/7/learners-progress')
      .set('Authorization', 'Bearer token-1');

    expect(res.status).to.equal(403);
    expect(res.body).to.deep.equal({ error: 'You can only view learners for your own courses' });
  });

  it('GET /partner/courses/:courseId/learners-progress returns 403 for non-partner user', async () => {
    sinon.stub(supabase.auth, 'getUser').resolves({
      data: { user: { id: 'regular-1', user_metadata: { account_type: 'regular', is_partner: false } } },
      error: null,
    });

    const profileMaybeSingle = sinon.stub().resolves({
      data: { account_type: 'regular', is_partner: false },
      error: null,
    });

    const fromStub = sinon.stub(supabase, 'from');
    fromStub.withArgs('profiles').returns({
      select: sinon.stub().withArgs('account_type, is_partner').returns({
        eq: sinon.stub().withArgs('id', 'regular-1').returns({ maybeSingle: profileMaybeSingle }),
      }),
    });

    const res = await request(app)
      .get('/course-access/partner/courses/7/learners-progress')
      .set('Authorization', 'Bearer token-1');

    expect(res.status).to.equal(403);
    expect(res.body).to.deep.equal({ error: 'Partner account required' });
  });
});
