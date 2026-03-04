import * as chai from 'chai';
import sinon from 'sinon';
import request from 'supertest';
import express from 'express';

import courseAuthoringRouter from '../routes/course-authoring.mjs';
import supabase from '../config/supabase.mjs';

const expect = chai.expect;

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

  it('POST /course-authoring/courses creates a draft community course', async () => {
    sinon.stub(supabase.auth, 'getUser').resolves({ data: { user: { id: 'user-1' } }, error: null });

    const insertStub = sinon.stub().callsFake((payload) => {
      expect(payload).to.include({
        title: 'My Course',
        difficulty: 'beginner',
        source: 'community',
        status: 'draft',
        is_public: false,
        created_by: 'user-1'
      });

      return {
        select: sinon.stub().withArgs('id, title, description, difficulty, lesson_count, source, status, is_public, created_by, created_at, updated_at').returns({
          single: sinon.stub().resolves({
            data: {
              id: 22,
              title: 'My Course',
              description: null,
              difficulty: 'beginner',
              lesson_count: 0,
              source: 'community',
              status: 'draft',
              is_public: false,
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
      .send({ title: 'My Course' });

    expect(res.status).to.equal(201);
    expect(res.body.course).to.include({ id: 22, title: 'My Course', status: 'draft' });
  });

  it('POST /course-authoring/courses/:courseId/lessons returns 404 for non-owned course', async () => {
    sinon.stub(supabase.auth, 'getUser').resolves({ data: { user: { id: 'user-1' } }, error: null });

    const maybeSingleStub = sinon.stub().resolves({ data: null, error: null });
    const eqSourceStub = sinon.stub().withArgs('source', 'community').returns({ maybeSingle: maybeSingleStub });
    const eqCreatedStub = sinon.stub().withArgs('created_by', 'user-1').returns({ eq: eqSourceStub });
    const eqIdStub = sinon.stub().withArgs('id', 999).returns({ eq: eqCreatedStub });

    sinon.stub(supabase, 'from').withArgs('courses').returns({
      select: sinon.stub().withArgs('id, title, lesson_count, created_by, source, status, is_public').returns({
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

  it('POST /course-authoring/lessons/:lessonId/exercises validates multiple-choice options', async () => {
    sinon.stub(supabase.auth, 'getUser').resolves({ data: { user: { id: 'user-1' } }, error: null });
    const fromStub = sinon.stub(supabase, 'from');

    const res = await request(app)
      .post('/course-authoring/lessons/lesson-1/exercises')
      .set('Authorization', 'Bearer token-1')
      .send({
        title: 'MCQ',
        type: 'multiple-choice',
        correctAnswer: 'B',
        options: [{ value: 'A', label: 'Option A' }]
      });

    expect(res.status).to.equal(400);
    expect(res.body).to.deep.equal({ error: 'Multiple-choice exercises require at least two options' });
    expect(fromStub.called).to.equal(false);
  });

  it('PATCH /course-authoring/courses/:courseId blocks publish when no lessons', async () => {
    sinon.stub(supabase.auth, 'getUser').resolves({ data: { user: { id: 'user-1' } }, error: null });

    const maybeSingleStub = sinon.stub().resolves({
      data: {
        id: 1,
        title: 'Draft Course',
        lesson_count: 0,
        created_by: 'user-1',
        source: 'community',
        status: 'draft',
        is_public: false
      },
      error: null
    });

    const eqSourceStub = sinon.stub().withArgs('source', 'community').returns({ maybeSingle: maybeSingleStub });
    const eqCreatedStub = sinon.stub().withArgs('created_by', 'user-1').returns({ eq: eqSourceStub });
    const eqIdStub = sinon.stub().withArgs('id', 1).returns({ eq: eqCreatedStub });

    const fromStub = sinon.stub(supabase, 'from');
    fromStub.withArgs('courses').returns({
      select: sinon.stub().withArgs('id, title, lesson_count, created_by, source, status, is_public').returns({
        eq: eqIdStub
      })
    });

    const res = await request(app)
      .patch('/course-authoring/courses/1')
      .set('Authorization', 'Bearer token-1')
      .send({ status: 'published' });

    expect(res.status).to.equal(400);
    expect(res.body).to.deep.equal({ error: 'A published course must contain at least one lesson' });
    expect(fromStub.calledOnce).to.equal(true);
  });
});
