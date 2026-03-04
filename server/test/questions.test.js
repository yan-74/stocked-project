import * as chai from 'chai';
import sinon from 'sinon';
import chaiAsPromised from 'chai-as-promised';
import questionRouter from '../routes/questions.mjs';
import supabase from '../config/supabase.mjs';
import request from 'supertest';
import express from 'express';
import supabase from '../config/supabase.mjs';

chai.use(chaiAsPromised);
const expect = chai.expect;

const CORRECT_JSON = {
  'exerciseId' : 'bos-1',
  'answer' : '2024-01-07'
};

const INCORRECT_JSON = {
  'exerciseId' : 'bos-1',
  'answer' : '2024-01-06'
};

const MISSING_JSON = {
  'exerciseId' : 'blah',
  'answer' : '2024-01-06'
};

describe('POST /question/check-answer', () => {
  let app;

  before(() => {
    app = express();
    app.use(express.json());
    app.use('/question', questionRouter);
  });

  afterEach(() => {
    sinon.restore();
  });

  it('should verify correct answer for a questionId', async () => {
    const fromStub = sinon.stub(supabase, 'from');
    fromStub.withArgs('exercises').returns({
      select: () => ({
        eq: () => ({
          single: async () => ({
            data: { correct_answer: '2024-01-07' },
            error: null,
          }),
        }),
      }),
    });
    
    const res = await request(app)
      .post('/question/check-answer')
      .send(CORRECT_JSON);

    expect(res.status).to.equal(200);
    expect(res.body).to.have.property('message', 'correct!');
  });
  
  it('should return incorrect for incorrect answer', async () => {
    const fromStub = sinon.stub(supabase, 'from');
    fromStub.withArgs('exercises').returns({
      select: () => ({
        eq: () => ({
          single: async () => ({
            data: { correct_answer: '2024-01-07' },
            error: null,
          }),
        }),
      }),
    });

    const res = await request(app)
      .post('/question/check-answer')
      .send(INCORRECT_JSON);

    expect(res.status).to.equal(200);
    expect(res.body).to.have.property('message', 'incorrect!');
  });

  it('should return 400 if unable to find question', async () => {
    const fromStub = sinon.stub(supabase, 'from');
    fromStub.withArgs('exercises').returns({
      select: () => ({
        eq: () => ({
          single: async () => ({
            data: null,
            error: { message: 'Not found' },
          }),
        }),
      }),
    });

    const res = await request(app)
      .post('/question/check-answer')
      .send(MISSING_JSON);

    expect(res.status).to.equal(400);
    expect(res.body).to.have.property('error', 'Exercise not found');
  });

  it('should return 400 if missing data', async () => {
    const res = await request(app)
      .post('/question/check-answer')
      .send({'questionId' : 'bos-1'});

    expect(res.status).to.equal(400);
    expect(res.body).to.have.property('error', 'Missing data');
  });

  it('should return 500 when exercises lookup fails', async () => {
    sinon.stub(supabase, 'from').withArgs('exercises').returns({
      select: sinon.stub().withArgs('id, correct_answer').returns({
        eq: sinon.stub().withArgs('id', CORRECT_JSON.exerciseId).returns({
          maybeSingle: sinon.stub().resolves({
            data: null,
            error: { message: 'db fail' },
          }),
        }),
      }),
    });

    const res = await request(app)
      .post('/question/check-answer')
      .send(CORRECT_JSON);

    expect(res.status).to.equal(500);
    expect(res.body).to.have.property('error', 'db fail');
  });
  
});
