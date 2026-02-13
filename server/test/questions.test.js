import * as chai from 'chai';
import sinon from 'sinon';
import chaiAsPromised from 'chai-as-promised';
import questionRouter from '../routes/questions.mjs';
import request from 'supertest';
import express from 'express';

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

describe('GET /question/check-answer', () => {
  let app;
  let fetchStub;

  before(() => {
    app = express();
    app.use(express.json());
    app.use('/question', questionRouter);
  });

  beforeEach(() => {
    fetchStub = sinon.stub(globalThis, 'fetch')
  })

  afterEach(() => {
    sinon.restore();
  });

  it('should verify correct answer for a questionId', async () => {
    fetchStub.resolves({
        ok: true,
        json: async () => {
            return CORRECT_JSON;
        }
    });
    
    const res = await request(app)
      .post('/question/check-answer')
      .send(CORRECT_JSON);

    expect(res.status).to.equal(200);
    expect(res.body).to.have.property('message', 'correct!');
  });
  
  it('should return incorrect for incorrect answer', async () => {
    fetchStub.resolves({
        ok: false,
        json: async () => {
            return INCORRECT_JSON;
        }
    })

    const res = await request(app)
      .post('/question/check-answer')
      .send(INCORRECT_JSON);

    expect(res.status).to.equal(200);
    expect(res.body).to.have.property('message', 'incorrect!');
  });

  it('should return 400 if unable to find question', async () => {
    fetchStub.resolves({
        ok: false,
        json: async () => {
            return MISSING_JSON;
        }
    })

    const res = await request(app)
      .post('/question/check-answer')
      .send(MISSING_JSON);

    expect(res.status).to.equal(400);
    expect(res.body).to.have.property('error', 'Exercise not found');
  });

  it('should return 400 if missing data', async () => {
    fetchStub.resolves({
        ok: false,
        json: async () => {
            return ({'questionId' : 'bos-1'});
        }
    })

    const res = await request(app)
      .post('/question/check-answer')
      .send({'questionId' : 'bos-1'});

    expect(res.status).to.equal(400);
    expect(res.body).to.have.property('error', 'Missing data');
  });
  
});
