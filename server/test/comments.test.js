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

  afterEach(() => {
    sinon.restore();
  });

  it('GET /comments -> 400 when lessonId query is missing', async () => {
    const fromStub = sinon.stub(supabase, 'from');

    const res = await request(app).get('/comments');

    expect(res.status).to.equal(400);
    expect(res.body).to.deep.equal({ error: 'lessonId query parameter is required' });
    expect(fromStub.called).to.equal(false);
  });

  it('GET /comments -> returns lesson comments oldest-first and preserves parent_id', async () => {
    const commentsRows = [
      {
        id: 1,
        username: 'Guest',
        comment: 'Helpful!',
        user_id: null,
        lesson_id: '1-2',
        parent_id: null,
        created_at: '2026-02-21T11:00:00.000Z'
      },
      {
        id: 2,
        username: 'Riad',
        comment: 'Nice lesson',
        user_id: 'user-1',
        lesson_id: '1-2',
        parent_id: 1,
        created_at: '2026-02-21T12:00:00.000Z'
      }
    ];

    const fromStub = sinon.stub(supabase, 'from');

    const commentsOrder = sinon.stub().callsFake(async (field, options) => {
      expect(field).to.equal('created_at');
      expect(options).to.deep.equal({ ascending: true });
      return { data: commentsRows, error: null };
    });

    const commentsEq = sinon.stub().callsFake((field, value) => {
      expect(field).to.equal('lesson_id');
      expect(value).to.equal('1-2');
      return {
        order: commentsOrder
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
    expect(res.body[0]).to.include({ id: 1, lesson_id: '1-2', username: 'Guest', parent_id: null });
    expect(res.body[0].profile).to.equal(null);
    expect(res.body[1]).to.include({ id: 2, lesson_id: '1-2', username: 'Riad', parent_id: 1 });
    expect(res.body[1].profile).to.deep.include({ id: 'user-1', username: 'Riad' });
    expect(res.body[1].profile.id).to.equal('user-1');
  });

  it('GET /comments -> 500 when database query errors', async () => {
    const fromStub = sinon.stub(supabase, 'from');
    fromStub.onFirstCall().returns({
      select: sinon.stub().returns({
        eq: sinon.stub().returns({
          order: sinon.stub().resolves({ data: null, error: new Error('DB down') })
        })
      })
    });

    const res = await request(app).get('/comments?lessonId=1-2');

    expect(res.status).to.equal(500);
    expect(res.body).to.deep.equal({ error: 'DB down' });
  });

  it('POST /comments -> 401 without Authorization header', async () => {
    const fromStub = sinon.stub(supabase, 'from');

    const res = await request(app)
      .post('/comments')
      .send({ comment: 'test', lessonId: '1-2' });

    expect(res.status).to.equal(401);
    expect(fromStub.called).to.equal(false);
  });

  it('POST /comments -> 400 when lessonId is missing', async () => {
    const fromStub = sinon.stub(supabase, 'from');
    sinon.stub(supabase.auth, 'getUser').resolves({ data: { user: { id: 'user-1' } }, error: null });

    const res = await request(app)
      .post('/comments')
      .set('Authorization', 'Bearer test-token')
      .send({ comment: 'No lesson id' });

    expect(res.status).to.equal(400);
    expect(res.body).to.deep.equal({ error: 'lessonId is required' });
    expect(fromStub.called).to.equal(false);
  });

  it('POST /comments -> 400 when comment is empty', async () => {
    const fromStub = sinon.stub(supabase, 'from');
    sinon.stub(supabase.auth, 'getUser').resolves({ data: { user: { id: 'user-1' } }, error: null });

    const res = await request(app)
      .post('/comments')
      .set('Authorization', 'Bearer test-token')
      .send({ comment: '   ', lessonId: '1-2' });

    expect(res.status).to.equal(400);
    expect(res.body).to.deep.equal({ error: 'Comment is required' });
    expect(fromStub.called).to.equal(false);
  });

  it('POST /comments -> 201 when comment is exactly 500 characters', async () => {
    sinon.stub(supabase.auth, 'getUser').resolves({ data: { user: { id: 'user-1' } }, error: null });
    const fromStub = sinon.stub(supabase, 'from');

    const exactComment = 'a'.repeat(500);

    fromStub.onFirstCall().returns({
      select: sinon.stub().returns({
        eq: sinon.stub().returns({
          maybeSingle: async () => ({ data: { username: 'Riad' }, error: null })
        })
      })
    });

    fromStub.onSecondCall().returns({
      insert: sinon.stub().callsFake((row) => ({
        select: () => ({
          single: async () => ({
            data: { id: 50, ...row, created_at: '2026-02-21T13:00:00.000Z' },
            error: null
          })
        })
      }))
    });

    const res = await request(app)
      .post('/comments')
      .set('Authorization', 'Bearer test-token')
      .send({ comment: exactComment, lessonId: '1-2' });

    expect(res.status).to.equal(201);
    expect(res.body.comment).to.equal(exactComment);
    expect(res.body.comment).to.have.length(500);
  });

  it('POST /comments -> 400 when comment exceeds 500 characters', async () => {
    const fromStub = sinon.stub(supabase, 'from');
    sinon.stub(supabase.auth, 'getUser').resolves({ data: { user: { id: 'user-1' } }, error: null });

    const res = await request(app)
      .post('/comments')
      .set('Authorization', 'Bearer test-token')
      .send({
        comment: 'a'.repeat(501),
        lessonId: '1-2'
      });

    expect(res.status).to.equal(400);
    expect(res.body).to.deep.equal({ error: 'Comment must be 500 characters or fewer' });
    expect(fromStub.called).to.equal(false);
  });

  it('POST /comments -> inserts lesson-scoped comment row', async () => {
    sinon.stub(supabase.auth, 'getUser').resolves({ data: { user: { id: 'user-1' } }, error: null });

    const fromStub = sinon.stub(supabase, 'from');

    // First call: profiles (fetch username by authenticated user id)
    fromStub.onFirstCall().returns({
      select: sinon.stub().returns({
        eq: sinon.stub().returns({
          maybeSingle: async () => ({ data: { username: 'Riad' }, error: null })
        })
      })
    });

    // Second call: comments (insert)
    const insertSpy = sinon.stub().callsFake((row) => {
      expect(row).to.deep.equal({
        username: 'Riad',
        comment: 'Scoped comment',
        lesson_id: '1-2',
        user_id: 'user-1'
      });

      return {
        select: () => ({
          single: async () => ({
            data: { id: 99, ...row, created_at: '2026-02-21T12:30:00.000Z' },
            error: null
          })
        })
      };
    });

    fromStub.onSecondCall().returns({
      insert: insertSpy
    });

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
      user_id: 'user-1'
    });
  });

  it('POST /comments -> inserts reply comment with parent_id', async () => {
    sinon.stub(supabase.auth, 'getUser').resolves({ data: { user: { id: 'user-1' } }, error: null });

    const fromStub = sinon.stub(supabase, 'from');

    // First call: parent comment lookup
    fromStub.onFirstCall().returns({
      select: sinon.stub().returns({
        eq: sinon.stub().returns({
          maybeSingle: async () => ({ data: { id: 7, lesson_id: '1-2' }, error: null })
        })
      })
    });

    // Second call: profiles (fetch username by authenticated user id)
    fromStub.onSecondCall().returns({
      select: sinon.stub().returns({
        eq: sinon.stub().returns({
          maybeSingle: async () => ({ data: { username: 'Riad' }, error: null })
        })
      })
    });

    // Third call: comments (insert)
    const insertSpy = sinon.stub().callsFake((row) => {
      expect(row).to.deep.equal({
        username: 'Riad',
        comment: 'Reply body',
        lesson_id: '1-2',
        user_id: 'user-1',
        parent_id: 7
      });

      return {
        select: () => ({
          single: async () => ({
            data: { id: 100, ...row, created_at: '2026-02-21T12:45:00.000Z' },
            error: null
          })
        })
      };
    });

    fromStub.onThirdCall().returns({
      insert: insertSpy
    });

    const res = await request(app)
      .post('/comments')
      .set('Authorization', 'Bearer test-token')
      .send({
        comment: ' Reply body ',
        lessonId: '1-2',
        parent_id: 7
      });

    expect(res.status).to.equal(201);
    expect(res.body).to.include({
      id: 100,
      username: 'Riad',
      comment: 'Reply body',
      lesson_id: '1-2',
      user_id: 'user-1',
      parent_id: 7
    });
  });

  it('POST /comments -> 500 when parent comment lookup errors', async () => {
    sinon.stub(supabase.auth, 'getUser').resolves({ data: { user: { id: 'user-1' } }, error: null });

    const fromStub = sinon.stub(supabase, 'from');
    fromStub.onFirstCall().returns({
      select: sinon.stub().returns({
        eq: sinon.stub().returns({
          maybeSingle: async () => ({ data: null, error: new Error('Parent lookup failed') })
        })
      })
    });

    const res = await request(app)
      .post('/comments')
      .set('Authorization', 'Bearer test-token')
      .send({ comment: 'Reply body', lessonId: '1-2', parent_id: 7 });

    expect(res.status).to.equal(500);
    expect(res.body).to.deep.equal({ error: 'Parent lookup failed' });
  });

  it('POST /comments -> 400 when user profile is not found', async () => {
    sinon.stub(supabase.auth, 'getUser').resolves({ data: { user: { id: 'user-1' } }, error: null });

    const fromStub = sinon.stub(supabase, 'from');

    fromStub.onFirstCall().returns({
      select: sinon.stub().returns({
        eq: sinon.stub().returns({
          maybeSingle: async () => ({ data: null, error: null })
        })
      })
    });

    const res = await request(app)
      .post('/comments')
      .set('Authorization', 'Bearer test-token')
      .send({ comment: 'Hello', lessonId: '1-2' });

    expect(res.status).to.equal(400);
    expect(res.body).to.deep.equal({ error: 'User profile not found' });
  });

  it('POST /comments -> 500 when insert fails', async () => {
    sinon.stub(supabase.auth, 'getUser').resolves({ data: { user: { id: 'user-1' } }, error: null });

    const fromStub = sinon.stub(supabase, 'from');

    fromStub.onFirstCall().returns({
      select: sinon.stub().returns({
        eq: sinon.stub().returns({
          maybeSingle: async () => ({ data: { username: 'Riad' }, error: null })
        })
      })
    });

    fromStub.onSecondCall().returns({
      insert: sinon.stub().returns({
        select: () => ({
          single: async () => ({ data: null, error: new Error('Insert failed') })
        })
      })
    });

    const res = await request(app)
      .post('/comments')
      .set('Authorization', 'Bearer test-token')
      .send({ comment: 'Will fail', lessonId: '1-2' });

    expect(res.status).to.equal(500);
    expect(res.body).to.deep.equal({ error: 'Insert failed' });
  });

  it('POST /comments -> 400 when parent_id is invalid', async () => {
    const fromStub = sinon.stub(supabase, 'from');
    sinon.stub(supabase.auth, 'getUser').resolves({ data: { user: { id: 'user-1' } }, error: null });

    const res = await request(app)
      .post('/comments')
      .set('Authorization', 'Bearer test-token')
      .send({
        comment: 'Reply body',
        lessonId: '1-2',
        parent_id: ''
      });

    expect(res.status).to.equal(400);
    expect(res.body).to.deep.equal({ error: 'parent_id must be a positive integer when provided' });
    expect(fromStub.called).to.equal(false);
  });

  it('POST /comments -> 400 when reply exceeds 500 characters', async () => {
    const fromStub = sinon.stub(supabase, 'from');
    sinon.stub(supabase.auth, 'getUser').resolves({ data: { user: { id: 'user-1' } }, error: null });

    const res = await request(app)
      .post('/comments')
      .set('Authorization', 'Bearer test-token')
      .send({
        comment: 'b'.repeat(501),
        lessonId: '1-2',
        parent_id: 7
      });

    expect(res.status).to.equal(400);
    expect(res.body).to.deep.equal({ error: 'Comment must be 500 characters or fewer' });
    expect(fromStub.called).to.equal(false);
  });

  it('POST /comments -> 400 when parent comment does not exist', async () => {
    sinon.stub(supabase.auth, 'getUser').resolves({ data: { user: { id: 'user-1' } }, error: null });

    const fromStub = sinon.stub(supabase, 'from');
    fromStub.onFirstCall().returns({
      select: sinon.stub().returns({
        eq: sinon.stub().returns({
          maybeSingle: async () => ({ data: null, error: null })
        })
      })
    });

    const res = await request(app)
      .post('/comments')
      .set('Authorization', 'Bearer test-token')
      .send({
        comment: 'Reply body',
        lessonId: '1-2',
        parent_id: 999
      });

    expect(res.status).to.equal(400);
    expect(res.body).to.deep.equal({ error: 'Parent comment not found' });
    expect(fromStub.calledOnce).to.equal(true);
  });

  it('POST /comments -> 400 when parent comment belongs to another lesson', async () => {
    sinon.stub(supabase.auth, 'getUser').resolves({ data: { user: { id: 'user-1' } }, error: null });

    const fromStub = sinon.stub(supabase, 'from');
    fromStub.onFirstCall().returns({
      select: sinon.stub().returns({
        eq: sinon.stub().returns({
          maybeSingle: async () => ({ data: { id: 7, lesson_id: '2-1' }, error: null })
        })
      })
    });

    const res = await request(app)
      .post('/comments')
      .set('Authorization', 'Bearer test-token')
      .send({
        comment: 'Reply body',
        lessonId: '1-2',
        parent_id: 7
      });

    expect(res.status).to.equal(400);
    expect(res.body).to.deep.equal({ error: 'Reply must use the same lessonId as the parent comment' });
    expect(fromStub.calledOnce).to.equal(true);
  });
});
