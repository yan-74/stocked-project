import * as chai from 'chai';
import sinon from 'sinon';
import request from 'supertest';
import express from 'express';

import progressRouter from '../routes/progress.mjs';
import supabase from '../config/supabase.mjs';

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

    const fromStub = sinon.stub(supabase, 'from');
    fromStub.callsFake((table) => {
      expect(table).to.equal('users_exercises');
      return {
        upsert: async () => ({ data: null, error: null }),
      };
    });

    const res = await request(app)
      .post('/progress/exercise/100')
      .set('Authorization', 'Bearer test-token')
      .send({ progress: 3 });

    expect(res.status).to.equal(200);
    expect(res.body).to.have.property('message', 'Exercise progress updated');
  });

  it('POST /course/:courseId -> upserts course progress', async () => {
    sinon.stub(supabase.auth, 'getUser').resolves({ data: { user: { id: 'user-1' } }, error: null });

    const fromStub = sinon.stub(supabase, 'from');
    fromStub.callsFake((table) => {
      expect(table).to.equal('users_courses');
      return {
        upsert: async () => ({ data: null, error: null }),
      };
    });

    const res = await request(app)
      .post('/progress/course/7')
      .set('Authorization', 'Bearer test-token')
      .send({ progress: 88 });

    expect(res.status).to.equal(200);
    expect(res.body).to.have.property('message', 'Course progress updated');
  });
});
