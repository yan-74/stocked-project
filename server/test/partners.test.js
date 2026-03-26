import * as chai from 'chai';
import sinon from 'sinon';
import request from 'supertest';
import express from 'express';

import partnersRouter from '../routes/partners.mjs';
import supabase from '../config/supabase.mjs';

const expect = chai.expect;

describe('Partners API', () => {
  let app;

  before(() => {
    app = express();
    app.use('/partners', partnersRouter);
  });

  afterEach(() => {
    sinon.restore();
  });

  // Helper: builds a stub chain for the profiles query.
  // profiles query: .select(...).order('username', { ascending: true })
  function stubProfiles(data, error = null) {
    return {
      select: sinon.stub().returns({
        order: sinon.stub().resolves({ data, error }),
      }),
    };
  }

  // Helper: builds a stub chain for the courses query.
  // courses query: .select(...).in(...).eq('source', 'community').order('created_at', ...)
  function stubCourses(data, error = null) {
    return {
      select: sinon.stub().returns({
        in: sinon.stub().returns({
          eq: sinon.stub().returns({
            order: sinon.stub().resolves({ data, error }),
          }),
        }),
      }),
    };
  }

  it('GET /partners -> returns partners with nested courses and stats', async () => {
    const fromStub = sinon.stub(supabase, 'from');

    fromStub.withArgs('profiles').returns(stubProfiles([
      { id: 'p1', username: 'alice', avatar_url: null, bio: 'Bio A', account_type: 'partner', is_partner: true },
      { id: 'p2', username: 'bob', avatar_url: 'http://img.test/bob.png', bio: null, account_type: 'partner', is_partner: true },
    ]));

    fromStub.withArgs('courses').returns(stubCourses([
      { id: 1, title: 'Course A', difficulty: 'beginner', lesson_count: 3, created_by: 'p1', created_at: '2026-01-01' },
      { id: 2, title: 'Course B', difficulty: 'advanced', lesson_count: 5, created_by: 'p1', created_at: '2026-02-01' },
      { id: 3, title: 'Course C', difficulty: 'intermediate', lesson_count: 4, created_by: 'p2', created_at: '2026-03-01' },
    ]));

    const res = await request(app).get('/partners');

    expect(res.status).to.equal(200);
    expect(res.body.partners).to.have.length(2);

    // Alice has two courses
    const alice = res.body.partners.find((p) => p.id === 'p1');
    expect(alice.username).to.equal('alice');
    expect(alice.bio).to.equal('Bio A');
    expect(alice.courses).to.have.length(2);
    expect(alice.courses[0].id).to.equal(1);
    expect(alice.courses[1].id).to.equal(2);

    // Bob has one course
    const bob = res.body.partners.find((p) => p.id === 'p2');
    expect(bob.username).to.equal('bob');
    expect(bob.avatar_url).to.equal('http://img.test/bob.png');
    expect(bob.courses).to.have.length(1);

    // Stats reflect the full data set
    expect(res.body.stats).to.deep.equal({
      partner_count: 2,
      course_count: 3,
      lesson_count: 12,
    });
  });

  it('GET /partners -> course IDs are integers', async () => {
    const fromStub = sinon.stub(supabase, 'from');

    fromStub.withArgs('profiles').returns(stubProfiles([
      { id: 'p1', username: 'alice', avatar_url: null, bio: null, account_type: 'partner', is_partner: true },
    ]));

    fromStub.withArgs('courses').returns(stubCourses([
      { id: 7, title: 'Test Course', difficulty: 'beginner', lesson_count: 2, created_by: 'p1', created_at: '2026-01-01' },
    ]));

    const res = await request(app).get('/partners');

    expect(res.status).to.equal(200);
    expect(res.body.partners[0].courses[0].id).to.be.a('number');
    expect(res.body.partners[0].courses[0].id).to.equal(7);
  });

  it('GET /partners -> excludes non-partner profiles', async () => {
    const fromStub = sinon.stub(supabase, 'from');

    fromStub.withArgs('profiles').returns(stubProfiles([
      { id: 'p1', username: 'partner_user', avatar_url: null, bio: 'I teach', account_type: 'partner', is_partner: true },
      { id: 'r1', username: 'regular_user', avatar_url: null, bio: null, account_type: 'regular', is_partner: false },
    ]));

    fromStub.withArgs('courses').returns(stubCourses([]));

    const res = await request(app).get('/partners');

    expect(res.status).to.equal(200);
    expect(res.body.partners).to.have.length(1);
    expect(res.body.partners[0].id).to.equal('p1');
  });

  it('GET /partners -> includes partners with zero courses', async () => {
    const fromStub = sinon.stub(supabase, 'from');

    fromStub.withArgs('profiles').returns(stubProfiles([
      { id: 'p1', username: 'new_partner', avatar_url: null, bio: 'Just started', account_type: 'partner', is_partner: true },
    ]));

    fromStub.withArgs('courses').returns(stubCourses([]));

    const res = await request(app).get('/partners');

    expect(res.status).to.equal(200);
    expect(res.body.partners).to.have.length(1);
    expect(res.body.partners[0].courses).to.deep.equal([]);
    expect(res.body.stats.course_count).to.equal(0);
    expect(res.body.stats.lesson_count).to.equal(0);
  });

  it('GET /partners -> returns empty array when no partners exist', async () => {
    const fromStub = sinon.stub(supabase, 'from');

    fromStub.withArgs('profiles').returns(stubProfiles([
      { id: 'r1', username: 'regular', avatar_url: null, bio: null, account_type: 'regular', is_partner: false },
    ]));

    const res = await request(app).get('/partners');

    expect(res.status).to.equal(200);
    expect(res.body.partners).to.deep.equal([]);
    expect(res.body.stats).to.deep.equal({ partner_count: 0, course_count: 0, lesson_count: 0 });
  });

  it('GET /partners -> returns 200 with empty data when profiles table is empty', async () => {
    const fromStub = sinon.stub(supabase, 'from');

    fromStub.withArgs('profiles').returns(stubProfiles([]));

    const res = await request(app).get('/partners');

    expect(res.status).to.equal(200);
    expect(res.body.partners).to.deep.equal([]);
    expect(res.body.stats).to.deep.equal({ partner_count: 0, course_count: 0, lesson_count: 0 });
  });

  it('GET /partners -> includes bio field in response', async () => {
    const fromStub = sinon.stub(supabase, 'from');

    fromStub.withArgs('profiles').returns(stubProfiles([
      { id: 'p1', username: 'mentor', avatar_url: null, bio: 'Experienced trader', account_type: 'partner', is_partner: true },
    ]));

    fromStub.withArgs('courses').returns(stubCourses([]));

    const res = await request(app).get('/partners');

    expect(res.status).to.equal(200);
    expect(res.body.partners[0]).to.have.property('bio', 'Experienced trader');
  });

  it('GET /partners -> stats match returned data', async () => {
    const fromStub = sinon.stub(supabase, 'from');

    fromStub.withArgs('profiles').returns(stubProfiles([
      { id: 'p1', username: 'alpha', avatar_url: null, bio: null, account_type: 'partner', is_partner: true },
      { id: 'p2', username: 'beta', avatar_url: null, bio: null, account_type: 'partner', is_partner: true },
    ]));

    fromStub.withArgs('courses').returns(stubCourses([
      { id: 1, title: 'C1', difficulty: 'beginner', lesson_count: 10, created_by: 'p1', created_at: '2026-01-01' },
      { id: 2, title: 'C2', difficulty: 'advanced', lesson_count: 7, created_by: 'p2', created_at: '2026-02-01' },
    ]));

    const res = await request(app).get('/partners');

    expect(res.body.stats.partner_count).to.equal(res.body.partners.length);
    expect(res.body.stats.course_count).to.equal(2);
    expect(res.body.stats.lesson_count).to.equal(17);
  });

  it('GET /partners -> returns 500 when profiles query fails', async () => {
    const fromStub = sinon.stub(supabase, 'from');

    fromStub.withArgs('profiles').returns(stubProfiles(null, { message: 'DB error' }));

    const res = await request(app).get('/partners');

    expect(res.status).to.equal(500);
    expect(res.body.error).to.equal('Failed to load partners');
  });

  it('GET /partners -> returns 500 when courses query fails', async () => {
    const fromStub = sinon.stub(supabase, 'from');

    fromStub.withArgs('profiles').returns(stubProfiles([
      { id: 'p1', username: 'partner', avatar_url: null, bio: null, account_type: 'partner', is_partner: true },
    ]));

    fromStub.withArgs('courses').returns(stubCourses(null, { message: 'DB error' }));

    const res = await request(app).get('/partners');

    expect(res.status).to.equal(500);
    expect(res.body.error).to.equal('Failed to load partners');
  });
});
