import * as chai from 'chai';
import sinon from 'sinon';
import request from 'supertest';
import express from 'express';

import commentsRouter from '../routes/comments.mjs';
import supabase from '../config/supabase.mjs';

const expect = chai.expect;

describe('Comments API', () => {
  let app;

  before(() => {
    app = express();
    app.use(express.json());
    app.use('/comments', commentsRouter);
  });

  beforeEach(() => {
    // Stub JWT verification so POST tests don't need a real Supabase token.
    sinon.stub(supabase.auth, 'getUser').resolves({
      data: { user: { id: 'user-1' } },
      error: null,
    });
  });

  afterEach(() => {
    sinon.restore();
  });

  // ── GET ──────────────────────────────────────────────────────────────────────

  it('GET /comments -> 400 when lessonId query is missing', async () => {
    const fromStub = sinon.stub(supabase, 'from');

    const res = await request(app).get('/comments');

    expect(res.status).to.equal(400);
    expect(res.body).to.deep.equal({ error: 'lessonId query parameter is required' });
    expect(fromStub.called).to.equal(false);
  });

  it('GET /comments -> returns only lesson-scoped comments with profiles', async () => {
    const commentsRows = [
      {
        id: 2,
        username: 'Riad',
        comment: 'Nice lesson',
        user_id: 'user-1',
        lesson_id: '1-2',
        created_at: '2026-02-21T12:00:00.000Z'
      },
      {
        id: 1,
        username: 'Guest',
        comment: 'Helpful!',
        user_id: null,
        lesson_id: '1-2',
        created_at: '2026-02-21T11:00:00.000Z'
      }
    ];

    const fromStub = sinon.stub(supabase, 'from');

    const commentsEq = sinon.stub().callsFake((field, value) => {
      expect(field).to.equal('lesson_id');
      expect(value).to.equal('1-2');
      return {
        order: async () => ({ data: commentsRows, error: null })
      };
    });

    fromStub.onFirstCall().returns({
      select: sinon.stub().returns({
        eq: commentsEq
      })
    });

    const profilesIn = sinon.stub().callsFake(async (field, ids) => {
      expect(field).to.equal('id');
      expect(ids).to.deep.equal(['user-1']);
      return {
        data: [
          { id: 'user-1', username: 'Riad', avatar_url: 'avatar.png', badges: ['bronze'] }
        ],
        error: null
      };
    });

    fromStub.onSecondCall().returns({
      select: sinon.stub().returns({
        in: profilesIn
      })
    });

    const res = await request(app).get('/comments?lessonId=1-2');

    expect(res.status).to.equal(200);
    expect(res.body).to.have.length(2);
    expect(res.body[0]).to.include({ lesson_id: '1-2', username: 'Riad' });
    expect(res.body[0].profile).to.deep.include({ id: 'user-1', username: 'Riad' });
    expect(res.body[1]).to.include({ lesson_id: '1-2', username: 'Guest' });
    expect(res.body[1].profile).to.equal(null);
  });

  // ── POST ─────────────────────────────────────────────────────────────────────

  it('POST /comments -> 401 when Authorization header is missing', async () => {
    const res = await request(app).post('/comments').send({
      comment: 'Should fail',
      lessonId: '1-2',
    });

    expect(res.status).to.equal(401);
  });

  it('POST /comments -> 400 when lessonId is missing', async () => {
    const fromStub = sinon.stub(supabase, 'from');

    const res = await request(app)
      .post('/comments')
      .set('Authorization', 'Bearer test-token')
      .send({ comment: 'No lesson id' });

    expect(res.status).to.equal(400);
    expect(res.body).to.deep.equal({ error: 'lessonId is required' });
    expect(fromStub.called).to.equal(false);
  });

  it('POST /comments -> inserts comment with username from profile', async () => {
    const fromStub = sinon.stub(supabase, 'from');

    // First call: profiles lookup
    fromStub.onFirstCall().returns({
      select: sinon.stub().returns({
        eq: sinon.stub().returns({
          single: async () => ({
            data: { username: 'Riad' },
            error: null,
          }),
        }),
      }),
    });

    // Second call: comments insert
    const insertSpy = sinon.stub().callsFake((row) => {
      expect(row).to.deep.equal({
        username: 'Riad',
        comment: 'Scoped comment',
        lesson_id: '1-2',
        user_id: 'user-1',
      });

      return {
        select: () => ({
          single: async () => ({
            data: { id: 99, ...row, created_at: '2026-02-21T12:30:00.000Z' },
            error: null,
          }),
        }),
      };
    });

    fromStub.onSecondCall().returns({ insert: insertSpy });

    const res = await request(app)
      .post('/comments')
      .set('Authorization', 'Bearer test-token')
      .send({
        comment: ' Scoped comment ',
        lessonId: ' 1-2 ',
      });

    expect(res.status).to.equal(201);
    expect(res.body).to.include({
      id: 99,
      username: 'Riad',
      comment: 'Scoped comment',
      lesson_id: '1-2',
      user_id: 'user-1',
    });
  });
});