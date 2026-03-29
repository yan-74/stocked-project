import * as chai from 'chai';
import sinon from 'sinon';
import request from 'supertest';
import express from 'express';

import coursesRouter from '../routes/courses.mjs';
import supabase from '../config/supabase.mjs';

const expect = chai.expect;

function makeEqChain(terminals = {}) {
  const chain = {
    eq: sinon.stub().callsFake(() => chain),
    ...terminals
  };

  return chain;
}

describe('Courses API', () => {
  let app;

  before(() => {
    app = express();
    app.use('/courses', coursesRouter);
  });

  afterEach(() => {
    sinon.restore();
  });

  it('GET /courses/partners/:userId/previews -> returns partner authored course previews', async () => {
    const fromStub = sinon.stub(supabase, 'from');

    const profileMaybeSingle = sinon.stub().resolves({
      data: {
        id: 'partner-1',
        username: 'partner_user',
        account_type: 'partner',
        is_partner: true,
      },
      error: null,
    });
    const profileEq = sinon.stub().withArgs('id', 'partner-1').returns({ maybeSingle: profileMaybeSingle });

    const coursesOrder = sinon.stub();
    coursesOrder.onFirstCall().returns({ order: coursesOrder });
    coursesOrder.onSecondCall().resolves({
      data: [{ id: 3, title: 'Created Course', source: 'community' }],
      error: null,
    });

    const coursesEqSource = sinon.stub().withArgs('source', 'community').returns({ order: coursesOrder });
    const coursesEqCreatedBy = sinon.stub().withArgs('created_by', 'partner-1').returns({ eq: coursesEqSource });

    fromStub.withArgs('profiles').returns({
      select: sinon.stub().withArgs('id, username, account_type, is_partner').returns({ eq: profileEq })
    });
    fromStub.withArgs('courses').returns({
      select: sinon.stub().withArgs('id, title, description, difficulty, lesson_count, source, created_at').returns({
        eq: coursesEqCreatedBy
      })
    });

    const res = await request(app).get('/courses/partners/partner-1/previews');

    expect(res.status).to.equal(200);
    expect(res.body.partner).to.deep.equal({ id: 'partner-1', username: 'partner_user' });
    expect(res.body.courses).to.deep.equal([{ id: 3, title: 'Created Course', source: 'community' }]);
  });

  it('GET /courses/partners/:userId/previews -> returns 404 for regular profile', async () => {
    const profileMaybeSingle = sinon.stub().resolves({
      data: {
        id: 'regular-1',
        username: 'regular_user',
        account_type: 'regular',
        is_partner: false,
      },
      error: null,
    });
    const profileEq = sinon.stub().withArgs('id', 'regular-1').returns({ maybeSingle: profileMaybeSingle });

    const fromStub = sinon.stub(supabase, 'from');
    fromStub.withArgs('profiles').returns({
      select: sinon.stub().withArgs('id, username, account_type, is_partner').returns({ eq: profileEq })
    });

    const res = await request(app).get('/courses/partners/regular-1/previews');

    expect(res.status).to.equal(404);
    expect(res.body).to.deep.equal({ error: 'Partner profile not found' });
    expect(fromStub.withArgs('courses').called).to.equal(false);
  });

  it('GET /courses -> returns courses with lesson lists grouped by course_id', async () => {
    const courseRows = [
      { id: 1, title: 'Course 1', description: 'Intro', difficulty: 'Beginner', lesson_count: 2, source: 'official' },
      { id: 2, title: 'Course 2', description: 'Next', difficulty: 'Intermediate', lesson_count: 1, source: 'community' }
    ];

    const lessonRows = [
      { id: '1-1', course_id: 1, title: 'Lesson 1' },
      { id: '1-2', course_id: 1, title: 'Lesson 2' },
      { id: '2-1', course_id: 2, title: 'Lesson A' }
    ];

    const fromStub = sinon.stub(supabase, 'from');
    // builder for course query: object exposing an `order` method that can chain twice
    const courseOrderObj = { order: sinon.stub() };
    courseOrderObj.order.onFirstCall().returns(courseOrderObj); // first call returns same object
    courseOrderObj.order.onSecondCall().resolves({ data: courseRows, error: null });

    fromStub.onFirstCall().returns({
      select: sinon.stub().returns(courseOrderObj)
    });

    // lessons query only needs a simple one-call order
    fromStub.onSecondCall().returns({
      select: sinon.stub().returns({
        order: async () => ({ data: lessonRows, error: null })
      })
    });

    const res = await request(app).get('/courses');

    expect(res.status).to.equal(200);
    expect(res.body).to.have.property('courses').that.is.an('array').with.length(2);
    expect(res.body.courses[0]).to.include({ id: 1, title: 'Course 1', source: 'official' });
    expect(res.body.courses[0].lessons).to.deep.equal([
      { id: '1-1', title: 'Lesson 1' },
      { id: '1-2', title: 'Lesson 2' }
    ]);
    expect(res.body.courses[1]).to.include({ source: 'community' });
    expect(res.body.courses[1].lessons).to.deep.equal([{ id: '2-1', title: 'Lesson A' }]);

    // ensure the query ordered by source then id
    expect(courseOrderObj.order.calledTwice).to.be.true;
    expect(courseOrderObj.order.firstCall.args).to.deep.equal(['source', { ascending: false }]);
    expect(courseOrderObj.order.secondCall.args).to.deep.equal(['id', { ascending: true }]);
  });

  it('GET /courses -> returns 400 when courses table query fails', async () => {
    // create stubbed builder object with `order` method that chains twice and returns an error
    const orderErrorObj = { order: sinon.stub() };
    orderErrorObj.order.onFirstCall().returns(orderErrorObj);
    orderErrorObj.order.onSecondCall().resolves({ data: null, error: { message: 'db fail' } });

    sinon.stub(supabase, 'from').returns({
      select: sinon.stub().returns(orderErrorObj)
    });

    const res = await request(app).get('/courses');

    expect(res.status).to.equal(400);
    expect(res.body).to.deep.equal({ error: 'db fail' });

    // ordering chain should still be invoked even when db error
    expect(orderErrorObj.order.calledTwice).to.be.true;
  });

  it('GET /courses/:courseId -> returns 400 for invalid courseId', async () => {
    const fromStub = sinon.stub(supabase, 'from');

    const res = await request(app).get('/courses/not-a-number');

    expect(res.status).to.equal(400);
    expect(res.body).to.deep.equal({ error: 'Invalid courseId' });
    expect(fromStub.called).to.equal(false);
  });

  it('GET /courses/:courseId -> returns one course with lessons', async () => {
    const courseRow = { id: 1, title: 'Course 1', description: 'Intro', difficulty: 'Beginner', lesson_count: 2, source: 'official' };
    const lessonRows = [
      { id: '1-1', title: 'Lesson 1' },
      { id: '1-2', title: 'Lesson 2' }
    ];

    const fromStub = sinon.stub(supabase, 'from');

    fromStub.onFirstCall().returns({
      select: sinon.stub().callsFake((fields) => {
        // ensure source column is included
        expect(fields).to.include('source');
        return {
          eq: sinon.stub().callsFake((field, value) => {
            expect(field).to.equal('id');
            expect(value).to.equal(1);
            return {
              single: async () => ({ data: courseRow, error: null })
            };
          })
        };
      })
    });

    fromStub.onSecondCall().returns({
      select: sinon.stub().returns({
        eq: sinon.stub().callsFake((field, value) => {
          expect(field).to.equal('course_id');
          expect(value).to.equal(1);
          return {
            order: async () => ({ data: lessonRows, error: null })
          };
        })
      })
    });

    const res = await request(app).get('/courses/1');

    expect(res.status).to.equal(200);
    expect(res.body.course).to.include({ id: 1, title: 'Course 1', source: 'official' });
    expect(res.body.course.lessons).to.deep.equal(lessonRows);
  });

  it('GET /courses/:courseId -> returns 400 when course does not exist', async () => {
    sinon.stub(supabase, 'from').returns({
      select: sinon.stub().returns({
        eq: sinon.stub().returns({
          single: async () => ({ data: null, error: { message: 'not found' } })
        })
      })
    });

    const res = await request(app).get('/courses/999');

    expect(res.status).to.equal(400);
    expect(res.body).to.deep.equal({ error: 'Course not found' });
  });

  it('GET /courses/:courseId/lessons/:lessonId -> returns 400 for invalid courseId', async () => {
    const fromStub = sinon.stub(supabase, 'from');

    const res = await request(app).get('/courses/0/lessons/1-1');

    expect(res.status).to.equal(400);
    expect(res.body).to.deep.equal({ error: 'Invalid courseId' });
    expect(fromStub.called).to.equal(false);
  });

  it('GET /courses/:courseId/lessons/:lessonId -> returns lesson with sections and exercises', async () => {
    const fromStub = sinon.stub(supabase, 'from');

    const queue = [
      {
        table: 'courses',
        builder: {
          select: () => ({
            eq: () => ({
              single: async () => ({ data: { id: 1, title: 'Course 1' }, error: null })
            })
          })
        }
      },
      {
        table: 'lessons',
        builder: {
          select: () => {
            const chain = makeEqChain({
              single: async () => ({ data: { id: '1-1', title: 'Lesson 1', course_id: 1 }, error: null })
            });
            return chain;
          }
        }
      },
      {
        table: 'sections',
        builder: {
          select: () => ({
            eq: () => ({
              order: async () => ({
                data: [
                  { heading: 'What is BOS?', image: null, paragraphs: ['p1'], list: ['l1'] }
                ],
                error: null
              })
            })
          })
        }
      },
      {
        table: 'exercises',
        builder: {
          select: () => ({
            eq: () => ({
              order: async () => ({
                data: [{ id: 10, title: 'Exercise 1', type: 'multi_choice', legend: 'Pick best answer' }],
                error: null
              })
            })
          })
        }
      },
      {
        table: 'exercises_options',
        builder: {
          select: () => ({
            in: sinon.stub().callsFake((field, values) => {
              expect(field).to.equal('exercise_id');
              expect(values).to.deep.equal([10]);
              return {
                order: async () => ({
                  data: [
                    { exercise_id: 10, value: 'A', label: 'Correct' },
                    { exercise_id: 10, value: 'B', label: 'Wrong' }
                  ],
                  error: null
                })
              };
            })
          })
        }
      },
      {
        table: 'exercises_data',
        builder: {
          select: () => ({
            in: sinon.stub().callsFake((field, values) => {
              expect(field).to.equal('exercise_id');
              expect(values).to.deep.equal([10]);
              return {
                order: async () => ({
                  data: [
                    {
                      exercise_id: 10,
                      time: '2026-01-01',
                      open: '100.5',
                      close: '102.2',
                      high: '105.0',
                      low: '99.8'
                    }
                  ],
                  error: null
                })
              };
            })
          })
        }
      }
    ];

    fromStub.callsFake((table) => {
      const next = queue.shift();
      expect(next.table).to.equal(table);
      return next.builder;
    });

    const res = await request(app).get('/courses/1/lessons/1-1');

    expect(res.status).to.equal(200);
    expect(res.body.lesson).to.include({ id: '1-1', title: 'Lesson 1', course_title: 'Course 1' });
    expect(res.body.lesson.sections).to.have.length(1);
    expect(res.body.lesson.exercises).to.have.length(1);
    expect(res.body.lesson.content).to.have.length(3);
    expect(res.body.lesson.content[0]).to.deep.equal({ type: 'paragraph', heading: 'What is BOS?', content: 'p1' });
    expect(res.body.lesson.content[1]).to.deep.equal({ type: 'list', heading: 'What is BOS?', content: ['l1'] });
    expect(res.body.lesson.content[2].type).to.equal('exercise');
    expect(res.body.lesson.content[2].heading).to.equal('Exercise 1');
    expect(res.body.lesson.content[2].content).to.include({
      id: 10,
      title: 'Exercise 1',
      type: 'multi_choice',
      legend: 'Pick best answer'
    });
    expect(res.body.lesson.content[2].content.options).to.deep.equal([
      { value: 'A', label: 'Correct' },
      { value: 'B', label: 'Wrong' }
    ]);
    expect(res.body.lesson.content[2].content.data).to.deep.equal([
      {
        time: '2026-01-01',
        open: 100.5,
        close: 102.2,
        high: 105,
        low: 99.8
      }
    ]);
    expect(res.body.lesson.exercises[0]).to.include({
      id: 10,
      title: 'Exercise 1',
      type: 'multi_choice',
      legend: 'Pick best answer'
    });
    expect(res.body.lesson.exercises[0].options).to.deep.equal([
      { value: 'A', label: 'Correct' },
      { value: 'B', label: 'Wrong' }
    ]);
    expect(res.body.lesson.exercises[0].data).to.deep.equal([
      {
        time: '2026-01-01',
        open: 100.5,
        close: 102.2,
        high: 105,
        low: 99.8
      }
    ]);
    expect(queue.length).to.equal(0);
  });

  it('GET /courses/:courseId/lessons/:lessonId -> returns 400 when lesson does not exist', async () => {
    const fromStub = sinon.stub(supabase, 'from');

    fromStub.onFirstCall().returns({
      select: sinon.stub().returns({
        eq: sinon.stub().returns({
          single: async () => ({ data: { id: 1, title: 'Course 1' }, error: null })
        })
      })
    });

    fromStub.onSecondCall().returns({
      select: sinon.stub().returns({
        eq: sinon.stub().returns({
          eq: sinon.stub().returns({
            single: async () => ({ data: null, error: { message: 'missing lesson' } })
          })
        })
      })
    });

    const res = await request(app).get('/courses/1/lessons/missing');

    expect(res.status).to.equal(400);
    expect(res.body).to.deep.equal({ error: 'Lesson not found' });
  });

  it('GET /courses/:courseId/lessons/:lessonId -> requires auth for partner community course lessons', async () => {
    const fromStub = sinon.stub(supabase, 'from');

    fromStub.onFirstCall().returns({
      select: sinon.stub().returns({
        eq: sinon.stub().returns({
          single: async () => ({
            data: { id: 7, title: 'Partner Course', source: 'community', created_by: 'partner-1' },
            error: null,
          })
        })
      })
    });

    fromStub.onSecondCall().returns({
      select: sinon.stub().returns({
        eq: sinon.stub().withArgs('id', 'partner-1').returns({
          maybeSingle: async () => ({
            data: { id: 'partner-1', account_type: 'partner', is_partner: true },
            error: null,
          })
        })
      })
    });

    const res = await request(app).get('/courses/7/lessons/7-1');

    expect(res.status).to.equal(401);
    expect(res.body).to.deep.equal({ error: 'Authentication required for this lesson' });
  });

  it('GET /courses/:courseId/lessons/:lessonId -> bypasses partner gating when feature flag is disabled', async () => {
    const previousFlag = process.env.ENABLE_PARTNER_COURSE_ACCESS;
    process.env.ENABLE_PARTNER_COURSE_ACCESS = 'false';

    try {
      const fromStub = sinon.stub(supabase, 'from');

      fromStub.onFirstCall().returns({
        select: sinon.stub().returns({
          eq: sinon.stub().returns({
            single: async () => ({
              data: { id: 7, title: 'Partner Course', source: 'community', created_by: 'partner-1' },
              error: null,
            })
          })
        })
      });

      fromStub.onSecondCall().returns({
        select: sinon.stub().returns({
          eq: sinon.stub().returns({
            eq: sinon.stub().returns({
              single: async () => ({ data: { id: '7-1', title: 'Lesson 1', course_id: 7 }, error: null })
            })
          })
        })
      });

      fromStub.onThirdCall().returns({
        select: sinon.stub().returns({
          eq: sinon.stub().returns({
            order: async () => ({ data: [], error: null })
          })
        })
      });

      fromStub.onCall(3).returns({
        select: sinon.stub().returns({
          eq: sinon.stub().returns({
            order: async () => ({ data: [], error: null })
          })
        })
      });

      const res = await request(app).get('/courses/7/lessons/7-1');

      expect(res.status).to.equal(200);
      expect(res.body).to.have.property('lesson');
    } finally {
      if (typeof previousFlag === 'undefined') {
        delete process.env.ENABLE_PARTNER_COURSE_ACCESS;
      } else {
        process.env.ENABLE_PARTNER_COURSE_ACCESS = previousFlag;
      }
    }
  });

  it('GET /courses/:courseId/lessons/:lessonId -> returns 500 when exercises options query fails', async () => {
    const fromStub = sinon.stub(supabase, 'from');

    const queue = [
      {
        table: 'courses',
        builder: {
          select: () => ({
            eq: () => ({
              single: async () => ({ data: { id: 1, title: 'Course 1' }, error: null })
            })
          })
        }
      },
      {
        table: 'lessons',
        builder: {
          select: () => makeEqChain({
            single: async () => ({ data: { id: '1-1', title: 'Lesson 1', course_id: 1 }, error: null })
          })
        }
      },
      {
        table: 'sections',
        builder: {
          select: () => ({
            eq: () => ({
              order: async () => ({ data: [], error: null })
            })
          })
        }
      },
      {
        table: 'exercises',
        builder: {
          select: () => ({
            eq: () => ({
              order: async () => ({ data: [{ id: 10, title: 'E', type: 'x', legend: 'y' }], error: null })
            })
          })
        }
      },
      {
        table: 'exercises_options',
        builder: {
          select: () => ({
            in: () => ({
              order: async () => ({ data: null, error: { message: 'options db fail' } })
            })
          })
        }
      },
      {
        table: 'exercises_data',
        builder: {
          select: () => ({
            in: () => ({
              order: async () => ({ data: [], error: null })
            })
          })
        }
      }
    ];

    fromStub.callsFake((table) => {
      const next = queue.shift();
      expect(next.table).to.equal(table);
      return next.builder;
    });

    const res = await request(app).get('/courses/1/lessons/1-1');

    expect(res.status).to.equal(500);
    expect(res.body).to.deep.equal({ error: 'Failed to fetch lesson details' });
  });

  it('GET /courses -> returns 500 when lessons query fails after courses fetched', async () => {
    const courseRows = [
      { id: 1, title: 'Course 1', description: 'Intro', difficulty: 'Beginner', lesson_count: 2, source: 'official' }
    ];

    const fromStub = sinon.stub(supabase, 'from');
    // courses query builder with chained order
    const courseOrderObj = { order: sinon.stub() };
    courseOrderObj.order.onFirstCall().returns(courseOrderObj);
    courseOrderObj.order.onSecondCall().resolves({ data: courseRows, error: null });

    fromStub.onFirstCall().returns({ select: sinon.stub().returns(courseOrderObj) });

    // lessons query returns an error which should be thrown and caught
    fromStub.onSecondCall().returns({ select: sinon.stub().returns({ order: async () => ({ data: null, error: { message: 'lessons db fail' } }) }) });

    const res = await request(app).get('/courses');

    expect(res.status).to.equal(500);
    expect(res.body).to.deep.equal({ error: 'Failed to fetch courses' });
  });

  it('GET /courses/:courseId -> returns 500 when lessons query errors', async () => {
    const fromStub = sinon.stub(supabase, 'from');

    // first call returns course row ok
    fromStub.onFirstCall().returns({
      select: sinon.stub().returns({
        eq: sinon.stub().returns({ single: async () => ({ data: { id: 1, title: 'Course 1' }, error: null }) })
      })
    });

    // second call (lessons) fails with an error
    fromStub.onSecondCall().returns({
      select: sinon.stub().returns({
        eq: sinon.stub().returns({ order: async () => ({ data: null, error: { message: 'lessons fail' } }) })
      })
    });

    const res = await request(app).get('/courses/1');

    expect(res.status).to.equal(500);
    expect(res.body).to.deep.equal({ error: 'Failed to fetch courses' });
  });

  it('GET /courses/:courseId/lessons/:lessonId -> returns 500 when sections or exercises query errors', async () => {
    const fromStub = sinon.stub(supabase, 'from');

    const queue = [
      {
        table: 'courses',
        builder: {
          select: () => ({ eq: () => ({ single: async () => ({ data: { id: 1, title: 'Course 1' }, error: null }) }) })
        }
      },
      {
        table: 'lessons',
        builder: {
          select: () => makeEqChain({ single: async () => ({ data: { id: '1-1', title: 'Lesson 1', course_id: 1 }, error: null }) })
        }
      },
      {
        table: 'sections',
        builder: {
          select: () => ({ eq: () => ({ order: async () => ({ data: null, error: { message: 'sections fail' } }) }) })
        }
      },
      {
        table: 'exercises',
        builder: {
          select: () => ({ eq: () => ({ order: async () => ({ data: [], error: null }) }) })
        }
      }
    ];

    fromStub.callsFake((table) => {
      const next = queue.shift();
      expect(next.table).to.equal(table);
      return next.builder;
    });

    const res = await request(app).get('/courses/1/lessons/1-1');

    expect(res.status).to.equal(500);
    expect(res.body).to.deep.equal({ error: 'Failed to fetch lesson details' });
  });

  it('GET /courses/:courseId/lessons/:lessonId -> returns lesson when there are no exercises', async () => {
    const fromStub = sinon.stub(supabase, 'from');

    const queue = [
      {
        table: 'courses',
        builder: {
          select: () => ({ eq: () => ({ single: async () => ({ data: { id: 1, title: 'Course 1' }, error: null }) }) })
        }
      },
      {
        table: 'lessons',
        builder: {
          select: () => makeEqChain({ single: async () => ({ data: { id: '1-1', title: 'Lesson 1', course_id: 1 }, error: null }) })
        }
      },
      {
        table: 'sections',
        builder: {
          select: () => ({ eq: () => ({ order: async () => ({ data: [], error: null }) }) })
        }
      },
      {
        table: 'exercises',
        builder: {
          select: () => ({ eq: () => ({ order: async () => ({ data: [], error: null }) }) })
        }
      }
    ];

    fromStub.callsFake((table) => {
      const next = queue.shift();
      expect(next.table).to.equal(table);
      return next.builder;
    });

    const res = await request(app).get('/courses/1/lessons/1-1');

    expect(res.status).to.equal(200);
    expect(res.body.lesson).to.include({ id: '1-1', title: 'Lesson 1', course_title: 'Course 1' });
    expect(res.body.lesson.exercises).to.deep.equal([]);
    expect(res.body.lesson.content).to.deep.equal([]);
  });

  it('GET /courses -> returns empty courses array when no courses exist', async () => {
    const fromStub = sinon.stub(supabase, 'from');

    // courses query returns no rows
    const courseOrderObj = { order: sinon.stub() };
    courseOrderObj.order.onFirstCall().returns(courseOrderObj);
    courseOrderObj.order.onSecondCall().resolves({ data: [], error: null });

    fromStub.onFirstCall().returns({ select: sinon.stub().returns(courseOrderObj) });

    const res = await request(app).get('/courses');

    expect(res.status).to.equal(200);
    expect(res.body).to.have.property('courses').that.is.an('array').with.length(0);
  });

  it('GET /courses -> handles courses query returning null data', async () => {
    const fromStub = sinon.stub(supabase, 'from');

    // courses query returns data: null (distinct from empty array)
    const courseOrderObj = { order: sinon.stub() };
    courseOrderObj.order.onFirstCall().returns(courseOrderObj);
    courseOrderObj.order.onSecondCall().resolves({ data: null, error: null });

    fromStub.onFirstCall().returns({ select: sinon.stub().returns(courseOrderObj) });

    const res = await request(app).get('/courses');

    expect(res.status).to.equal(200);
    expect(res.body).to.have.property('courses').that.is.an('array').with.length(0);
  });

  it('GET /courses/:courseId -> handles lessons query returning null data', async () => {
    const fromStub = sinon.stub(supabase, 'from');

    fromStub.onFirstCall().returns({
      select: sinon.stub().returns({
        eq: sinon.stub().returns({ single: async () => ({ data: { id: 2, title: 'C2' }, error: null }) })
      })
    });

    fromStub.onSecondCall().returns({
      select: sinon.stub().returns({
        eq: sinon.stub().returns({ order: async () => ({ data: null, error: null }) })
      })
    });

    const res = await request(app).get('/courses/2');

    expect(res.status).to.equal(200);
    expect(res.body.course.lessons).to.deep.equal([]);
  });

  it('GET /courses/:courseId/lessons/:lessonId -> returns 400 when course lookup returns error', async () => {
    const fromStub = sinon.stub(supabase, 'from');

    fromStub.onFirstCall().returns({
      select: sinon.stub().returns({
        eq: sinon.stub().returns({ single: async () => ({ data: null, error: { message: 'no course' } }) })
      })
    });

    fromStub.onSecondCall().returns({
      select: sinon.stub().returns({
        eq: sinon.stub().returns({ single: async () => ({ data: { id: '1-1', title: 'L', course_id: 1 }, error: null }) })
      })
    });

    const res = await request(app).get('/courses/1/lessons/1-1');

    expect(res.status).to.equal(400);
    expect(res.body).to.deep.equal({ error: 'Course not found' });
  });

  it('GET /courses/:courseId/lessons/:lessonId -> returns 500 when exercises_data query fails', async () => {
    const fromStub = sinon.stub(supabase, 'from');

    const queue = [
      {
        table: 'courses',
        builder: {
          select: () => ({ eq: () => ({ single: async () => ({ data: { id: 1, title: 'Course 1' }, error: null }) }) })
        }
      },
      {
        table: 'lessons',
        builder: {
          select: () => makeEqChain({ single: async () => ({ data: { id: '1-1', title: 'Lesson 1', course_id: 1 }, error: null }) })
        }
      },
      {
        table: 'sections',
        builder: {
          select: () => ({ eq: () => ({ order: async () => ({ data: [], error: null }) }) })
        }
      },
      {
        table: 'exercises',
        builder: {
          select: () => ({ eq: () => ({ order: async () => ({ data: [{ id: 20, title: 'E2', type: 'x', legend: 'y' }], error: null }) }) })
        }
      },
      {
        table: 'exercises_options',
        builder: {
          select: () => ({ in: () => ({ order: async () => ({ data: [], error: null }) }) })
        }
      },
      {
        table: 'exercises_data',
        builder: {
          select: () => ({ in: () => ({ order: async () => ({ data: null, error: { message: 'data fail' } }) }) })
        }
      }
    ];

    fromStub.callsFake((table) => {
      const next = queue.shift();
      expect(next.table).to.equal(table);
      return next.builder;
    });

    const res = await request(app).get('/courses/1/lessons/1-1');

    expect(res.status).to.equal(500);
    expect(res.body).to.deep.equal({ error: 'Failed to fetch lesson details' });
  });

  it('GET /courses/:courseId/lessons/:lessonId -> preserves non-numeric exercise data values via toNumber', async () => {
    const fromStub = sinon.stub(supabase, 'from');

    const queue = [
      {
        table: 'courses',
        builder: {
          select: () => ({ eq: () => ({ single: async () => ({ data: { id: 1, title: 'Course 1' }, error: null }) }) })
        }
      },
      {
        table: 'lessons',
        builder: {
          select: () => makeEqChain({ single: async () => ({ data: { id: '1-1', title: 'Lesson 1', course_id: 1 }, error: null }) })
        }
      },
      {
        table: 'sections',
        builder: {
          select: () => ({ eq: () => ({ order: async () => ({ data: [], error: null }) }) })
        }
      },
      {
        table: 'exercises',
        builder: {
          select: () => ({ eq: () => ({ order: async () => ({ data: [{ id: 30, title: 'E3', type: 'x', legend: 'y' }], error: null }) }) })
        }
      },
      {
        table: 'exercises_options',
        builder: {
          select: () => ({ in: () => ({ order: async () => ({ data: [], error: null }) }) })
        }
      },
      {
        table: 'exercises_data',
        builder: {
          select: () => ({ in: () => ({ order: async () => ({ data: [{ exercise_id: 30, time: '2026-01-02', open: 'N/A', close: null, high: 'NaN', low: undefined }], error: null }) }) })
        }
      }
    ];

    fromStub.callsFake((table) => {
      const next = queue.shift();
      expect(next.table).to.equal(table);
      return next.builder;
    });

    const res = await request(app).get('/courses/1/lessons/1-1');

    expect(res.status).to.equal(200);
    const dataPoint = res.body.lesson.exercises[0].data[0];
    expect(dataPoint.open).to.equal('N/A');
    expect(dataPoint.close).to.equal(null);
    expect(dataPoint.high).to.equal('NaN');
    expect(typeof dataPoint.low).to.equal('undefined');
  });
});
