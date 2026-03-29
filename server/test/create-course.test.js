import * as chai from 'chai';
import sinon from 'sinon';
import request from 'supertest';
import express from 'express';

import courseAuthoringRouter from '../routes/create-course.mjs';
import supabase from '../config/supabase.mjs';

const expect = chai.expect;
const PARTNER_AUTH_RESPONSE = {
  data: {
    user: {
      id: 'user-1',
      user_metadata: {
        account_type: 'partner',
        is_partner: true,
      },
    },
  },
  error: null,
};

describe('Course authoring routes', () => {
  let app;

  before(() => {
    app = express();
    app.use(express.json());
    app.use('/course-authoring', courseAuthoringRouter);
  });

  afterEach(() => {
    sinon.restore();
  });

  it('returns 401 when Authorization header is missing', async () => {
    const fromStub = sinon.stub(supabase, 'from');

    const res = await request(app).post('/course-authoring/courses').send({ title: 'My Course' });

    expect(res.status).to.equal(401);
    expect(res.body).to.deep.equal({ error: 'Missing or invalid Authorization header' });
    expect(fromStub.called).to.equal(false);
  });

  it('returns 401 when auth token is invalid', async () => {
    sinon.stub(supabase.auth, 'getUser').resolves({ data: { user: null }, error: { message: 'bad token' } });
    const fromStub = sinon.stub(supabase, 'from');

    const res = await request(app)
      .post('/course-authoring/courses')
      .set('Authorization', 'Bearer bad-token')
      .send({ title: 'My Course' });

    expect(res.status).to.equal(401);
    expect(res.body).to.deep.equal({ error: 'Invalid auth token' });
    expect(fromStub.called).to.equal(false);
  });

  it('returns 403 when authenticated user is not a partner', async () => {
    sinon.stub(supabase.auth, 'getUser').resolves({
      data: {
        user: {
          id: 'user-2',
          user_metadata: {
            account_type: 'regular',
            is_partner: false,
          },
        },
      },
      error: null,
    });

    const profileMaybeSingle = sinon.stub().resolves({
      data: {
        account_type: 'regular',
        is_partner: false,
      },
      error: null,
    });
    const profileEq = sinon.stub().withArgs('id', 'user-2').returns({ maybeSingle: profileMaybeSingle });

    const fromStub = sinon.stub(supabase, 'from');
    fromStub.withArgs('profiles').returns({
      select: sinon.stub().withArgs('account_type, is_partner').returns({ eq: profileEq })
    });

    const res = await request(app)
      .post('/course-authoring/courses')
      .set('Authorization', 'Bearer token-2')
      .send({ title: 'Forbidden Course' });

    expect(res.status).to.equal(403);
    expect(res.body).to.deep.equal({ error: 'Partner account required' });
    expect(fromStub.withArgs('courses').called).to.equal(false);
  });

  it('allows partner access via profile fallback when metadata is missing', async () => {
    sinon.stub(supabase.auth, 'getUser').resolves({ data: { user: { id: 'user-3' } }, error: null });

    const profileMaybeSingle = sinon.stub().resolves({
      data: {
        account_type: 'partner',
        is_partner: true,
      },
      error: null,
    });
    const profileEq = sinon.stub().withArgs('id', 'user-3').returns({ maybeSingle: profileMaybeSingle });

    const insertStub = sinon.stub().returns({
      select: sinon.stub().withArgs('id, title, description, difficulty, lesson_count, source, created_by, created_at').returns({
        single: sinon.stub().resolves({
          data: {
            id: 99,
            title: 'Partner Fallback Course',
            description: null,
            difficulty: 'beginner',
            lesson_count: 0,
            source: 'community',
            created_by: 'user-3',
          },
          error: null,
        })
      })
    });

    const fromStub = sinon.stub(supabase, 'from');
    fromStub.withArgs('profiles').returns({
      select: sinon.stub().withArgs('account_type, is_partner').returns({ eq: profileEq })
    });
    fromStub.withArgs('courses').returns({ insert: insertStub });

    const res = await request(app)
      .post('/course-authoring/courses')
      .set('Authorization', 'Bearer token-3')
      .send({ title: 'Partner Fallback Course', difficulty: 'beginner' });

    expect(res.status).to.equal(201);
    expect(res.body.course).to.include({ id: 99, title: 'Partner Fallback Course' });
  });

  it('GET /course-authoring/my-courses returns authored community courses', async () => {
    sinon.stub(supabase.auth, 'getUser').resolves(PARTNER_AUTH_RESPONSE);

    const orderStub = sinon.stub().withArgs('id', { ascending: true }).resolves({
      data: [{ id: 1, title: 'Intro', source: 'community' }],
      error: null
    });
    const eqSourceStub = sinon.stub().withArgs('source', 'community').returns({ order: orderStub });
    const eqCreatedStub = sinon.stub().withArgs('created_by', 'user-1').returns({ eq: eqSourceStub });

    sinon.stub(supabase, 'from').withArgs('courses').returns({
      select: sinon.stub().withArgs('id, title, description, difficulty, lesson_count, source, created_at').returns({
        eq: eqCreatedStub
      })
    });

    const res = await request(app)
      .get('/course-authoring/my-courses')
      .set('Authorization', 'Bearer token-1');

    expect(res.status).to.equal(200);
    expect(res.body).to.deep.equal({ courses: [{ id: 1, title: 'Intro', source: 'community' }] });
  });

  it('GET /course-authoring/my-courses returns 400 when supabase query errors', async () => {
    sinon.stub(supabase.auth, 'getUser').resolves(PARTNER_AUTH_RESPONSE);

    const orderStub = sinon.stub().withArgs('id', { ascending: true }).resolves({
      data: null,
      error: { message: 'db failed' }
    });
    const eqSourceStub = sinon.stub().withArgs('source', 'community').returns({ order: orderStub });
    const eqCreatedStub = sinon.stub().withArgs('created_by', 'user-1').returns({ eq: eqSourceStub });

    sinon.stub(supabase, 'from').withArgs('courses').returns({
      select: sinon.stub().withArgs('id, title, description, difficulty, lesson_count, source, created_at').returns({
        eq: eqCreatedStub
      })
    });

    const res = await request(app)
      .get('/course-authoring/my-courses')
      .set('Authorization', 'Bearer token-1');

    expect(res.status).to.equal(400);
    expect(res.body).to.deep.equal({ error: 'db failed' });
  });

  it('POST /course-authoring/courses returns 400 for missing title', async () => {
    sinon.stub(supabase.auth, 'getUser').resolves(PARTNER_AUTH_RESPONSE);
    const fromStub = sinon.stub(supabase, 'from');

    const res = await request(app)
      .post('/course-authoring/courses')
      .set('Authorization', 'Bearer token-1')
      .send({ description: 'No title here' });

    expect(res.status).to.equal(400);
    expect(res.body).to.deep.equal({ error: 'Missing course title' });
    expect(fromStub.called).to.equal(false);
  });

  it('POST /course-authoring/courses creates a draft community course', async () => {
    sinon.stub(supabase.auth, 'getUser').resolves(PARTNER_AUTH_RESPONSE);

    const insertStub = sinon.stub().callsFake((payload) => {
      expect(payload).to.include({
        title: 'My Course',
        difficulty: 'beginner',
        source: 'community',
        created_by: 'user-1'
      });
      expect(payload.lesson_count).to.equal(0);

      return {
        select: sinon.stub().withArgs('id, title, description, difficulty, lesson_count, source, created_by, created_at').returns({
          single: sinon.stub().resolves({
            data: {
              id: 22,
              title: 'My Course',
              description: null,
              difficulty: 'beginner',
              lesson_count: 0,
              source: 'community',
              created_by: 'user-1'
            },
            error: null
          })
        })
      };
    });

    sinon.stub(supabase, 'from').withArgs('courses').returns({ insert: insertStub });

    const res = await request(app)
      .post('/course-authoring/courses')
      .set('Authorization', 'Bearer token-1')
      .send({ title: 'My Course', difficulty: 'beginner' });

    expect(res.status).to.equal(201);
    expect(res.body.course).to.include({ id: 22, title: 'My Course', source: 'community' });
  });

  it('POST /course-authoring/courses returns 400 for invalid difficulty', async () => {
    sinon.stub(supabase.auth, 'getUser').resolves(PARTNER_AUTH_RESPONSE);
    const fromStub = sinon.stub(supabase, 'from');

    const res = await request(app)
      .post('/course-authoring/courses')
      .set('Authorization', 'Bearer token-1')
      .send({ title: 'Another Course', difficulty: 'expert' });

    expect(res.status).to.equal(400);
    expect(res.body).to.deep.equal({ error: 'Select a valid difficulty' });
    expect(fromStub.called).to.equal(false);
  });

  it('POST /course-authoring/courses/:courseId/lessons returns 400 for invalid course id', async () => {
    sinon.stub(supabase.auth, 'getUser').resolves(PARTNER_AUTH_RESPONSE);
    const fromStub = sinon.stub(supabase, 'from');

    const res = await request(app)
      .post('/course-authoring/courses/not-a-number/lessons')
      .set('Authorization', 'Bearer token-1')
      .send({ title: 'Lesson A' });

    expect(res.status).to.equal(400);
    expect(res.body).to.deep.equal({ error: 'Invalid course ID' });
    expect(fromStub.called).to.equal(false);
  });

  it('POST /course-authoring/courses/:courseId/lessons returns 400 for missing lesson title', async () => {
    sinon.stub(supabase.auth, 'getUser').resolves(PARTNER_AUTH_RESPONSE);
    const fromStub = sinon.stub(supabase, 'from');

    const res = await request(app)
      .post('/course-authoring/courses/1/lessons')
      .set('Authorization', 'Bearer token-1')
      .send({ description: 'No title' });

    expect(res.status).to.equal(400);
    expect(res.body).to.deep.equal({ error: 'Missing lesson title' });
    expect(fromStub.called).to.equal(false);
  });

  it('POST /course-authoring/courses/:courseId/lessons returns 404 for non-owned course', async () => {
    sinon.stub(supabase.auth, 'getUser').resolves(PARTNER_AUTH_RESPONSE);

    const maybeSingleStub = sinon.stub().resolves({ data: null, error: null });
    const eqSourceStub = sinon.stub().withArgs('source', 'community').returns({ maybeSingle: maybeSingleStub });
    const eqCreatedStub = sinon.stub().withArgs('created_by', 'user-1').returns({ eq: eqSourceStub });
    const eqIdStub = sinon.stub().withArgs('id', 999).returns({ eq: eqCreatedStub });

    sinon.stub(supabase, 'from').withArgs('courses').returns({
      select: sinon.stub().withArgs('id, title, lesson_count, created_by, source').returns({
        eq: eqIdStub
      })
    });

    const res = await request(app)
      .post('/course-authoring/courses/999/lessons')
      .set('Authorization', 'Bearer token-1')
      .send({ title: 'Lesson A' });

    expect(res.status).to.equal(404);
    expect(res.body).to.deep.equal({ error: 'Course not found' });
  });

  it('POST /course-authoring/courses/:courseId/lessons creates lesson and updates lesson_count', async () => {
    sinon.stub(supabase.auth, 'getUser').resolves(PARTNER_AUTH_RESPONSE);

    const maybeSingleStub = sinon.stub().resolves({
      data: {
        id: 1,
        title: 'Course A',
        lesson_count: 2,
        created_by: 'user-1',
        source: 'community'
      },
      error: null
    });
    const eqSourceGetStub = sinon.stub().withArgs('source', 'community').returns({ maybeSingle: maybeSingleStub });
    const eqCreatedGetStub = sinon.stub().withArgs('created_by', 'user-1').returns({ eq: eqSourceGetStub });
    const eqIdGetStub = sinon.stub().withArgs('id', 1).returns({ eq: eqCreatedGetStub });

    const updateEqSourceStub = sinon.stub().withArgs('source', 'community').resolves({ error: null });
    const updateEqCreatedStub = sinon.stub().withArgs('created_by', 'user-1').returns({ eq: updateEqSourceStub });
    const updateEqIdStub = sinon.stub().withArgs('id', 1).returns({ eq: updateEqCreatedStub });
    const updateStub = sinon.stub().callsFake((payload) => {
      expect(payload.lesson_count).to.equal(3);
      return { eq: updateEqIdStub };
    });

    const insertLessonStub = sinon.stub().callsFake((payload) => {
      expect(payload.course_id).to.equal(1);
      expect(payload.exercise_count).to.equal(0);
      expect(payload.sort_order).to.equal(4);
      return {
        select: sinon.stub().withArgs('id, course_id, title, description, exercise_count, created_at,sort_order').returns({
          single: sinon.stub().resolves({
            data: {
              id: 'lesson-1',
              course_id: 1,
              title: 'Lesson A',
              description: 'Lesson desc',
              exercise_count: 0,
              sort_order: 4
            },
            error: null
          })
        })
      };
    });

    const fromStub = sinon.stub(supabase, 'from');
    fromStub.withArgs('courses').returns({
      select: sinon.stub().withArgs('id, title, lesson_count, created_by, source').returns({ eq: eqIdGetStub }),
      update: updateStub
    });
    fromStub.withArgs('lessons').returns({ insert: insertLessonStub });

    const res = await request(app)
      .post('/course-authoring/courses/1/lessons')
      .set('Authorization', 'Bearer token-1')
      .send({ title: 'Lesson A', description: 'Lesson desc', sort_order: 4 });

    expect(res.status).to.equal(201);
    expect(res.body.lesson).to.include({ course_id: 1, title: 'Lesson A' });
  });

  it('POST /course-authoring/lessons/:lessonId/sections returns 404 when lesson not found', async () => {
    sinon.stub(supabase.auth, 'getUser').resolves(PARTNER_AUTH_RESPONSE);

    const maybeSingleStub = sinon.stub().resolves({ data: null, error: null });
    const eqIdStub = sinon.stub().withArgs('id', 'lesson-404').returns({ maybeSingle: maybeSingleStub });

    const fromStub = sinon.stub(supabase, 'from');
    fromStub.withArgs('lessons').returns({
      select: sinon.stub().withArgs('id, course_id, exercise_count').returns({ eq: eqIdStub })
    });

    const res = await request(app)
      .post('/course-authoring/lessons/lesson-404/sections')
      .set('Authorization', 'Bearer token-1')
      .send({ heading: 'Section A' });

    expect(res.status).to.equal(404);
    expect(res.body).to.deep.equal({ error: 'Lesson not found' });
    expect(fromStub.withArgs('courses').called).to.equal(false);
  });

  it('POST /course-authoring/lessons/:lessonId/sections creates section with normalized arrays', async () => {
    sinon.stub(supabase.auth, 'getUser').resolves(PARTNER_AUTH_RESPONSE);

    const lessonMaybeSingleStub = sinon.stub().resolves({ data: { id: 'lesson-1', course_id: 1, exercise_count: 0 }, error: null });
    const lessonEqIdStub = sinon.stub().withArgs('id', 'lesson-1').returns({ maybeSingle: lessonMaybeSingleStub });

    const courseMaybeSingleStub = sinon.stub().resolves({
      data: {
        id: 1,
        title: 'Course A',
        lesson_count: 1,
        created_by: 'user-1',
        source: 'community'
      },
      error: null
    });
    const courseEqSourceStub = sinon.stub().withArgs('source', 'community').returns({ maybeSingle: courseMaybeSingleStub });
    const courseEqCreatedStub = sinon.stub().withArgs('created_by', 'user-1').returns({ eq: courseEqSourceStub });
    const courseEqIdStub = sinon.stub().withArgs('id', 1).returns({ eq: courseEqCreatedStub });

    const insertSectionStub = sinon.stub().callsFake((payload) => {
      expect(payload.paragraphs).to.deep.equal(['Line 1', 'Line 2']);
      expect(payload.list).to.deep.equal(['Item 1']);
      return {
        select: sinon.stub().withArgs('id, lesson_id, heading, image, paragraphs, list, sort_order').returns({
          single: sinon.stub().resolves({
            data: {
              id: 31,
              lesson_id: 'lesson-1',
              heading: 'Section A',
              image: null,
              paragraphs: ['Line 1', 'Line 2'],
              list: ['Item 1'],
              sort_order: 2
            },
            error: null
          })
        })
      };
    });

    const fromStub = sinon.stub(supabase, 'from');
    fromStub.withArgs('lessons').returns({
      select: sinon.stub().withArgs('id, course_id, exercise_count').returns({ eq: lessonEqIdStub })
    });
    fromStub.withArgs('courses').returns({
      select: sinon.stub().withArgs('id, title, lesson_count, created_by, source').returns({ eq: courseEqIdStub })
    });
    fromStub.withArgs('sections').returns({ insert: insertSectionStub });

    const res = await request(app)
      .post('/course-authoring/lessons/lesson-1/sections')
      .set('Authorization', 'Bearer token-1')
      .send({
        heading: 'Section A',
        paragraphs: ['Line 1', ' ', null, 'Line 2'],
        list: ['Item 1', '', 5],
        sort_order: 2
      });

    expect(res.status).to.equal(201);
    expect(res.body.section).to.include({ id: 31, lesson_id: 'lesson-1', heading: 'Section A' });
  });

  it('POST /course-authoring/lessons/:lessonId/exercises returns 400 for missing required fields', async () => {
    sinon.stub(supabase.auth, 'getUser').resolves(PARTNER_AUTH_RESPONSE);
    const fromStub = sinon.stub(supabase, 'from');

    const res = await request(app)
      .post('/course-authoring/lessons/lesson-1/exercises')
      .set('Authorization', 'Bearer token-1')
      .send({ title: 'Only title' });

    expect(res.status).to.equal(400);
    expect(res.body).to.deep.equal({ error: 'Missing required field: type' });
    expect(fromStub.called).to.equal(false);
  });

  it('POST /course-authoring/lessons/:lessonId/exercises validates multiple-choice options', async () => {
    sinon.stub(supabase.auth, 'getUser').resolves(PARTNER_AUTH_RESPONSE);
    const fromStub = sinon.stub(supabase, 'from');

    const res = await request(app)
      .post('/course-authoring/lessons/lesson-1/exercises')
      .set('Authorization', 'Bearer token-1')
      .send({
        title: 'MCQ',
        type: 'multiple-choice',
        correct_answer: 'B',
        options: [{ value: 'A', label: 'Option A' }]
      });

    expect(res.status).to.equal(400);
    expect(res.body).to.deep.equal({ error: 'Multiple-choice exercises require at least 2 valid options' });
    expect(fromStub.called).to.equal(false);
  });

  it('POST /course-authoring/lessons/:lessonId/exercises validates multiple-choice correct answer', async () => {
    sinon.stub(supabase.auth, 'getUser').resolves(PARTNER_AUTH_RESPONSE);
    const fromStub = sinon.stub(supabase, 'from');

    const res = await request(app)
      .post('/course-authoring/lessons/lesson-1/exercises')
      .set('Authorization', 'Bearer token-1')
      .send({
        title: 'MCQ',
        type: 'multiple-choice',
        correct_answer: 'C',
        options: [
          { value: 'A', label: 'Option A' },
          { value: 'B', label: 'Option B' }
        ]
      });

    expect(res.status).to.equal(400);
    expect(res.body).to.deep.equal({ error: 'Correct answer must match one option value' });
    expect(fromStub.called).to.equal(false);
  });

  it('POST /course-authoring/lessons/:lessonId/exercises rejects duplicate option values', async () => {
    sinon.stub(supabase.auth, 'getUser').resolves(PARTNER_AUTH_RESPONSE);
    const fromStub = sinon.stub(supabase, 'from');

    const res = await request(app)
      .post('/course-authoring/lessons/lesson-1/exercises')
      .set('Authorization', 'Bearer token-1')
      .send({
        title: 'MCQ',
        type: 'multiple-choice',
        correct_answer: 'A',
        options: [
          { value: 'A', label: 'Option A1' },
          { value: 'A', label: 'Option A2' }
        ]
      });

    expect(res.status).to.equal(400);
    expect(res.body).to.deep.equal({ error: 'Option values must be unique' });
    expect(fromStub.called).to.equal(false);
  });

  it('POST /course-authoring/lessons/:lessonId/exercises rejects options for true-false exercises', async () => {
    sinon.stub(supabase.auth, 'getUser').resolves(PARTNER_AUTH_RESPONSE);
    const fromStub = sinon.stub(supabase, 'from');

    const res = await request(app)
      .post('/course-authoring/lessons/lesson-1/exercises')
      .set('Authorization', 'Bearer token-1')
      .send({
        title: 'TFQ',
        type: 'true-false',
        correct_answer: 'true',
        options: [ { value: 'A', label: 'Option A' } ]
      });

    expect(res.status).to.equal(400);
    expect(res.body).to.deep.equal({ error: 'True/false exercises must not include options' });
    expect(fromStub.called).to.equal(false);
  });

  it('POST /course-authoring/lessons/:lessonId/exercises validates true-false correct answer', async () => {
    sinon.stub(supabase.auth, 'getUser').resolves(PARTNER_AUTH_RESPONSE);
    const fromStub = sinon.stub(supabase, 'from');

    const res = await request(app)
      .post('/course-authoring/lessons/lesson-1/exercises')
      .set('Authorization', 'Bearer token-1')
      .send({
        title: 'TFQ',
        type: 'true-false',
        correct_answer: 'yes'
      });

    expect(res.status).to.equal(400);
    expect(res.body).to.deep.equal({ error: 'Correct answer for true-false exercises must be "true" or "false"' });
    expect(fromStub.called).to.equal(false);
  });

  it('POST /course-authoring/lessons/:lessonId/exercises creates true-false exercise without options', async () => {
    sinon.stub(supabase.auth, 'getUser').resolves(PARTNER_AUTH_RESPONSE);

    const lessonMaybeSingleStub = sinon.stub().resolves({ data: { id: 'lesson-1', course_id: 1, exercise_count: 3 }, error: null });
    const lessonEqIdStub = sinon.stub().withArgs('id', 'lesson-1').returns({ maybeSingle: lessonMaybeSingleStub });

    const courseMaybeSingleStub = sinon.stub().resolves({
      data: { id: 1, title: 'Course A', lesson_count: 1, created_by: 'user-1', source: 'community' },
      error: null
    });
    const courseEqSourceStub = sinon.stub().withArgs('source', 'community').returns({ maybeSingle: courseMaybeSingleStub });
    const courseEqCreatedStub = sinon.stub().withArgs('created_by', 'user-1').returns({ eq: courseEqSourceStub });
    const courseEqIdStub = sinon.stub().withArgs('id', 1).returns({ eq: courseEqCreatedStub });

    const insertExerciseStub = sinon.stub().callsFake((payload) => {
      expect(payload.lesson_id).to.equal('lesson-1');
      expect(payload.correct_answer).to.equal('true');
      expect(payload.type).to.equal('true-false');
      return {
        select: sinon.stub().withArgs('id, lesson_id, title, type, legend, sort_order').returns({
          single: sinon.stub().resolves({ data: { id: 'exercise-tf-1', lesson_id: 'lesson-1', title: 'TFQ', type: 'true-false', sort_order: 5 }, error: null })
        })
      };
    });

    const updateLessonStub = sinon.stub().callsFake((payload) => ({ eq: sinon.stub().withArgs('id', 'lesson-1').resolves({ error: null }) }));

    const fromStub = sinon.stub(supabase, 'from');
    fromStub.withArgs('lessons').returns({ select: sinon.stub().withArgs('id, course_id, exercise_count').returns({ eq: lessonEqIdStub }), update: updateLessonStub });
    fromStub.withArgs('courses').returns({ select: sinon.stub().withArgs('id, title, lesson_count, created_by, source').returns({ eq: courseEqIdStub }) });
    fromStub.withArgs('exercises').returns({ insert: insertExerciseStub });

    const res = await request(app)
      .post('/course-authoring/lessons/lesson-1/exercises')
      .set('Authorization', 'Bearer token-1')
      .send({ title: 'TFQ', type: 'true-false', correct_answer: 'true', sort_order: 5 });

    expect(res.status).to.equal(201);
    expect(res.body.exercise).to.include({ lesson_id: 'lesson-1', title: 'TFQ', type: 'true-false' });
    expect(fromStub.calledWith('exercises_options')).to.equal(false);
  });

  it('POST /course-authoring/lessons/:lessonId/exercises rejects options for short-answer exercises', async () => {
    sinon.stub(supabase.auth, 'getUser').resolves(PARTNER_AUTH_RESPONSE);
    const fromStub = sinon.stub(supabase, 'from');

    const res = await request(app)
      .post('/course-authoring/lessons/lesson-1/exercises')
      .set('Authorization', 'Bearer token-1')
      .send({
        title: 'Short Q',
        type: 'short-answer',
        correct_answer: 'foobar',
        options: [ { value: 'A', label: 'Option A' } ]
      });

    expect(res.status).to.equal(400);
    expect(res.body).to.deep.equal({ error: 'Short-answer exercises must not include options' });
    expect(fromStub.called).to.equal(false);
  });

  it('POST /course-authoring/lessons/:lessonId/exercises creates short-answer exercise without options', async () => {
    sinon.stub(supabase.auth, 'getUser').resolves(PARTNER_AUTH_RESPONSE);

    const lessonMaybeSingleStub = sinon.stub().resolves({ data: { id: 'lesson-1', course_id: 1, exercise_count: 3 }, error: null });
    const lessonEqIdStub = sinon.stub().withArgs('id', 'lesson-1').returns({ maybeSingle: lessonMaybeSingleStub });

    const courseMaybeSingleStub = sinon.stub().resolves({
      data: { id: 1, title: 'Course A', lesson_count: 1, created_by: 'user-1', source: 'community' },
      error: null
    });
    const courseEqSourceStub = sinon.stub().withArgs('source', 'community').returns({ maybeSingle: courseMaybeSingleStub });
    const courseEqCreatedStub = sinon.stub().withArgs('created_by', 'user-1').returns({ eq: courseEqSourceStub });
    const courseEqIdStub = sinon.stub().withArgs('id', 1).returns({ eq: courseEqCreatedStub });

    const insertExerciseStub = sinon.stub().callsFake((payload) => {
      expect(payload.lesson_id).to.equal('lesson-1');
      expect(payload.correct_answer).to.equal('foobar');
      expect(payload.type).to.equal('short-answer');
      return {
        select: sinon.stub().withArgs('id, lesson_id, title, type, legend, sort_order').returns({
          single: sinon.stub().resolves({ data: { id: 'exercise-sa-1', lesson_id: 'lesson-1', title: 'Short Q', type: 'short-answer', sort_order: 6 }, error: null })
        })
      };
    });

    const updateLessonStub = sinon.stub().callsFake((payload) => ({ eq: sinon.stub().withArgs('id', 'lesson-1').resolves({ error: null }) }));

    const fromStub = sinon.stub(supabase, 'from');
    fromStub.withArgs('lessons').returns({ select: sinon.stub().withArgs('id, course_id, exercise_count').returns({ eq: lessonEqIdStub }), update: updateLessonStub });
    fromStub.withArgs('courses').returns({ select: sinon.stub().withArgs('id, title, lesson_count, created_by, source').returns({ eq: courseEqIdStub }) });
    fromStub.withArgs('exercises').returns({ insert: insertExerciseStub });

    const res = await request(app)
      .post('/course-authoring/lessons/lesson-1/exercises')
      .set('Authorization', 'Bearer token-1')
      .send({ title: 'Short Q', type: 'short-answer', correct_answer: 'foobar', sort_order: 6 });

    expect(res.status).to.equal(201);
    expect(res.body.exercise).to.include({ lesson_id: 'lesson-1', title: 'Short Q', type: 'short-answer' });
    expect(fromStub.calledWith('exercises_options')).to.equal(false);
  });

  it('POST /course-authoring/lessons/:lessonId/exercises returns 404 when lesson is not owned', async () => {
    sinon.stub(supabase.auth, 'getUser').resolves(PARTNER_AUTH_RESPONSE);

    const lessonMaybeSingleStub = sinon.stub().resolves({ data: null, error: null });
    const lessonEqIdStub = sinon.stub().withArgs('id', 'lesson-404').returns({ maybeSingle: lessonMaybeSingleStub });

    sinon.stub(supabase, 'from').withArgs('lessons').returns({
      select: sinon.stub().withArgs('id, course_id, exercise_count').returns({ eq: lessonEqIdStub })
    });

    const res = await request(app)
      .post('/course-authoring/lessons/lesson-404/exercises')
      .set('Authorization', 'Bearer token-1')
      .send({
        title: 'Exercise A',
        type: 'multiple-choice',
        correct_answer: 'A',
        options: [
          { value: 'A', label: 'Option A' },
          { value: 'B', label: 'Option B' }
        ]
      });

    expect(res.status).to.equal(404);
    expect(res.body).to.deep.equal({ error: 'Lesson not found' });
  });

  it('POST /course-authoring/lessons/:lessonId/exercises creates exercise, options, and data rows', async () => {
    sinon.stub(supabase.auth, 'getUser').resolves(PARTNER_AUTH_RESPONSE);

    const lessonMaybeSingleStub = sinon.stub().resolves({ data: { id: 'lesson-1', course_id: 1, exercise_count: 3 }, error: null });
    const lessonEqIdStub = sinon.stub().withArgs('id', 'lesson-1').returns({ maybeSingle: lessonMaybeSingleStub });

    const courseMaybeSingleStub = sinon.stub().resolves({
      data: {
        id: 1,
        title: 'Course A',
        lesson_count: 1,
        created_by: 'user-1',
        source: 'community'
      },
      error: null
    });
    const courseEqSourceStub = sinon.stub().withArgs('source', 'community').returns({ maybeSingle: courseMaybeSingleStub });
    const courseEqCreatedStub = sinon.stub().withArgs('created_by', 'user-1').returns({ eq: courseEqSourceStub });
    const courseEqIdStub = sinon.stub().withArgs('id', 1).returns({ eq: courseEqCreatedStub });

    const insertExerciseStub = sinon.stub().callsFake((payload) => {
      expect(payload.lesson_id).to.equal('lesson-1');
      expect(payload.correct_answer).to.equal('A');
      expect(payload.sort_order).to.equal(7);
      return {
        select: sinon.stub().withArgs('id, lesson_id, title, type, legend, sort_order').returns({
          single: sinon.stub().resolves({
            data: {
              id: 'exercise-1',
              lesson_id: 'lesson-1',
              title: 'Exercise A',
              type: 'multiple-choice',
              legend: null,
              sort_order: 7
            },
            error: null
          })
        })
      };
    });

    const insertOptionsStub = sinon.stub().callsFake((rows) => {
      expect(rows.length).to.equal(2);
      expect(rows[0]).to.include({ value: 'A', label: 'Option A' });
      return Promise.resolve({ error: null });
    });

    const insertDataStub = sinon.stub().callsFake((rows) => {
      expect(rows.length).to.equal(1);
      expect(rows[0]).to.include({ time: '2024-01-01' });
      return Promise.resolve({ error: null });
    });

    const updateLessonEqIdStub = sinon.stub().withArgs('id', 'lesson-1').resolves({ error: null });
    const updateLessonStub = sinon.stub().callsFake((payload) => {
      expect(payload.exercise_count).to.equal(4);
      return { eq: updateLessonEqIdStub };
    });

    const fromStub = sinon.stub(supabase, 'from');
    fromStub.withArgs('lessons').returns({
      select: sinon.stub().withArgs('id, course_id, exercise_count').returns({ eq: lessonEqIdStub }),
      update: updateLessonStub
    });
    fromStub.withArgs('courses').returns({
      select: sinon.stub().withArgs('id, title, lesson_count, created_by, source').returns({ eq: courseEqIdStub })
    });
    fromStub.withArgs('exercises').returns({ insert: insertExerciseStub });
    fromStub.withArgs('exercises_options').returns({ insert: insertOptionsStub });
    fromStub.withArgs('exercises_data').returns({ insert: insertDataStub });

    const res = await request(app)
      .post('/course-authoring/lessons/lesson-1/exercises')
      .set('Authorization', 'Bearer token-1')
      .send({
        title: 'Exercise A',
        type: 'multiple-choice',
        correct_answer: 'A',
        sort_order: 7,
        options: [
          { value: 'A', label: 'Option A' },
          { value: 'B', label: 'Option B' }
        ],
        data: [
          { time: '2024-01-01', open: 10, close: 12, high: 13, low: 9 }
        ]
      });

    expect(res.status).to.equal(201);
    expect(res.body.exercise).to.include({ lesson_id: 'lesson-1', title: 'Exercise A' });
    expect(fromStub.calledWith('exercises_options')).to.equal(true);
    expect(fromStub.calledWith('exercises_data')).to.equal(true);
  });

  it('PATCH /course-authoring/courses/:courseId returns 400 when no updates are provided', async () => {
    sinon.stub(supabase.auth, 'getUser').resolves({ data: { user: { id: 'user-1' } }, error: null });
    const fromStub = sinon.stub(supabase, 'from');

    const res = await request(app)
      .patch('/course-authoring/courses/1')
      .set('Authorization', 'Bearer token-1')
      .send({});

    expect(res.status).to.equal(400);
    expect(res.body).to.deep.equal({ error: 'No updates provided' });
    expect(fromStub.called).to.equal(false);
  });

  it('PATCH /course-authoring/courses/:courseId updates course fields without lessons', async () => {
    sinon.stub(supabase.auth, 'getUser').resolves({ data: { user: { id: 'user-1' } }, error: null });

    const ownershipMaybeSingleStub = sinon.stub().resolves({
      data: { id: 1, title: 'Course A', lesson_count: 2, created_by: 'user-1', source: 'community' },
      error: null
    });
    const ownershipEqSourceStub = sinon.stub().withArgs('source', 'community').returns({ maybeSingle: ownershipMaybeSingleStub });
    const ownershipEqCreatedStub = sinon.stub().withArgs('created_by', 'user-1').returns({ eq: ownershipEqSourceStub });
    const ownershipEqIdStub = sinon.stub().withArgs('id', 1).returns({ eq: ownershipEqCreatedStub });

    const fetchSingleStub = sinon.stub().resolves({
      data: {
        id: 1,
        title: 'Updated Course',
        description: 'New description',
        difficulty: 'advanced',
        lesson_count: 2,
        source: 'community',
        created_by: 'user-1',
        created_at: '2026-03-20T00:00:00.000Z'
      },
      error: null
    });
    const fetchEqIdStub = sinon.stub().withArgs('id', 1).returns({ single: fetchSingleStub });

    const updateEqSourceStub = sinon.stub().withArgs('source', 'community').resolves({ error: null });
    const updateEqCreatedStub = sinon.stub().withArgs('created_by', 'user-1').returns({ eq: updateEqSourceStub });
    const updateEqIdStub = sinon.stub().withArgs('id', 1).returns({ eq: updateEqCreatedStub });
    const updateStub = sinon.stub().callsFake((payload) => {
      expect(payload).to.include({
        title: 'Updated Course',
        description: 'New description',
        difficulty: 'advanced'
      });
      return { eq: updateEqIdStub };
    });

    const selectStub = sinon.stub().callsFake((fields) => {
      if (fields.includes('lesson_count') && !fields.includes('description')) {
        return { eq: ownershipEqIdStub };
      }
      return { eq: fetchEqIdStub };
    });

    sinon.stub(supabase, 'from').withArgs('courses').returns({ select: selectStub, update: updateStub });

    const res = await request(app)
      .patch('/course-authoring/courses/1')
      .set('Authorization', 'Bearer token-1')
      .send({
        title: 'Updated Course',
        description: 'New description',
        difficulty: 'advanced'
      });

    expect(res.status).to.equal(200);
    expect(res.body.course).to.include({ id: 1, title: 'Updated Course', difficulty: 'advanced' });
  });

  it('GET /course-authoring/courses/:courseId/authoring returns nested authoring payload', async () => {
    sinon.stub(supabase.auth, 'getUser').resolves({ data: { user: { id: 'user-1' } }, error: null });

    const ownershipMaybeSingleStub = sinon.stub().resolves({
      data: { id: 1, title: 'Course A', lesson_count: 1, created_by: 'user-1', source: 'community' },
      error: null
    });
    const ownershipEqSourceStub = sinon.stub().withArgs('source', 'community').returns({ maybeSingle: ownershipMaybeSingleStub });
    const ownershipEqCreatedStub = sinon.stub().withArgs('created_by', 'user-1').returns({ eq: ownershipEqSourceStub });
    const ownershipEqIdStub = sinon.stub().withArgs('id', 1).returns({ eq: ownershipEqCreatedStub });

    const courseSingleStub = sinon.stub().resolves({
      data: {
        id: 1,
        title: 'Course A',
        description: 'Desc',
        difficulty: 'beginner',
        lesson_count: 1,
        source: 'community',
        created_by: 'user-1',
        created_at: '2026-03-20T00:00:00.000Z'
      },
      error: null
    });
    const courseEqIdStub = sinon.stub().withArgs('id', 1).returns({ single: courseSingleStub });

    const lessonOrderStub = sinon.stub().withArgs('sort_order', { ascending: true }).resolves({
      data: [
        { id: 'lesson-1', course_id: 1, title: 'Lesson 1', description: 'Lesson desc', sort_order: 0 }
      ],
      error: null
    });
    const lessonEqStub = sinon.stub().withArgs('course_id', 1).returns({ order: lessonOrderStub });

    const sectionOrderStub = sinon.stub().withArgs('sort_order', { ascending: true }).resolves({
      data: [
        {
          id: 101,
          lesson_id: 'lesson-1',
          heading: 'Section A',
          image: null,
          paragraphs: ['Line 1'],
          list: ['Item 1'],
          sort_order: 0
        }
      ],
      error: null
    });
    const sectionInStub = sinon.stub().withArgs('lesson_id', ['lesson-1']).returns({ order: sectionOrderStub });

    const exerciseOrderStub = sinon.stub().withArgs('sort_order', { ascending: true }).resolves({
      data: [
        {
          id: 'exercise-1',
          lesson_id: 'lesson-1',
          title: 'Exercise 1',
          type: 'multiple-choice',
          legend: 'Pick one',
          correct_answer: 'A',
          sort_order: 0
        }
      ],
      error: null
    });
    const exerciseInStub = sinon.stub().withArgs('lesson_id', ['lesson-1']).returns({ order: exerciseOrderStub });

    const optionsOrderStub = sinon.stub().withArgs('id', { ascending: true }).resolves({
      data: [
        { exercise_id: 'exercise-1', value: 'A', label: 'Option A' },
        { exercise_id: 'exercise-1', value: 'B', label: 'Option B' }
      ],
      error: null
    });
    const optionsInStub = sinon.stub().withArgs('exercise_id', ['exercise-1']).returns({ order: optionsOrderStub });

    const dataOrderStub = sinon.stub().withArgs('id', { ascending: true }).resolves({
      data: [
        { exercise_id: 'exercise-1', time: '2024-01-01', open: 10, close: 12, high: 13, low: 9 }
      ],
      error: null
    });
    const dataInStub = sinon.stub().withArgs('exercise_id', ['exercise-1']).returns({ order: dataOrderStub });

    const fromStub = sinon.stub(supabase, 'from');
    fromStub.withArgs('courses').returns({
      select: sinon.stub().callsFake((fields) => {
        if (fields.includes('lesson_count') && !fields.includes('description')) {
          return { eq: ownershipEqIdStub };
        }
        return { eq: courseEqIdStub };
      })
    });
    fromStub.withArgs('lessons').returns({
      select: sinon.stub().withArgs('id, course_id, title, description, sort_order').returns({ eq: lessonEqStub })
    });
    fromStub.withArgs('sections').returns({
      select: sinon.stub().withArgs('id, lesson_id, heading, image, paragraphs, list, sort_order').returns({ in: sectionInStub })
    });
    fromStub.withArgs('exercises').returns({
      select: sinon.stub().withArgs('id, lesson_id, title, type, legend, correct_answer, sort_order').returns({ in: exerciseInStub })
    });
    fromStub.withArgs('exercises_options').returns({
      select: sinon.stub().withArgs('exercise_id, value, label').returns({ in: optionsInStub })
    });
    fromStub.withArgs('exercises_data').returns({
      select: sinon.stub().withArgs('exercise_id, time, open, close, high, low').returns({ in: dataInStub })
    });

    const res = await request(app)
      .get('/course-authoring/courses/1/authoring')
      .set('Authorization', 'Bearer token-1');

    expect(res.status).to.equal(200);
    expect(res.body.course).to.include({ id: 1, title: 'Course A', difficulty: 'beginner' });
    expect(res.body.course.lessons).to.have.length(1);
    expect(res.body.course.lessons[0].sections).to.have.length(1);
    expect(res.body.course.lessons[0].exercises[0].options).to.have.length(2);
  });

});
