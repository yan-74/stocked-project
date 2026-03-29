import * as chai from 'chai';
import {
  getDifficultyByIndex,
  buildCourseRows,
  buildLessonRows,
  getLessonId,
  getExerciseId,
  buildSectionRows,
  buildExerciseRows,
  buildExerciseDataRows,
  buildExerciseOptionRows,
} from '../scripts/seed-courses.mjs';

const expect = chai.expect;

describe('seed-courses helpers', () => {
  const fixture = [
    {
      title: 'Course A',
      lessons: [
        {
          id: 'a-1',
          title: 'Lesson A1',
          sections: [
            {
              heading: 'Section A',
              type: 'paragraph',
              content: 'paragraph-1',
            },
            {
              heading: 'Chart image',
              type: 'image',
              content: '/images/example.png',
            },
            {
              heading: 'Checklist',
              type: 'list',
              content: ['item-1'],
            },
            {
              heading: 'Exercise block',
              type: 'exercise',
              content: {
                id: 'ex-a1',
                title: 'Exercise A1',
                type: 'multiple-choice',
                legend: 'Choose one',
                correctAnswer: 'A',
                data: [
                  { time: '2024-01-01', open: 1, high: 2, low: 0, close: 1 },
                  { time: '2024-01-02', open: 2, high: 3, low: 1, close: 2 },
                ],
                options: [
                  { value: 'A', label: 'Option A' },
                  { value: 'B', label: 'Option B' },
                ],
              },
            },
          ],
        },
      ],
    },
    {
      title: 'Course B',
      lessons: [
        {
          id: 'b-1',
          title: 'Lesson B1',
          sections: [],
        },
      ],
    },
    {
      title: 'Course C',
      lessons: [],
    },
  ];

  it('getDifficultyByIndex should map index to difficulty labels', () => {
    expect(getDifficultyByIndex(0)).to.equal('beginner');
    expect(getDifficultyByIndex(1)).to.equal('intermediate');
    expect(getDifficultyByIndex(2)).to.equal('advanced');
    expect(getDifficultyByIndex(99)).to.equal('advanced');
  });

  it('buildCourseRows should compute lesson_count and default description', () => {
    const rows = buildCourseRows(fixture);

    expect(rows).to.have.lengthOf(3);
    expect(rows[0]).to.deep.equal({
      id: 1,
      title: 'Course A',
      description: null,
      difficulty: 'beginner',
      lesson_count: 1,
    });
    expect(rows[1].difficulty).to.equal('intermediate');
    expect(rows[2].difficulty).to.equal('advanced');
  });

  it('buildLessonRows should map lessons to resolved course IDs', () => {
    const titleToCourseId = new Map([
      ['Course A', 10],
      ['Course B', 20],
      ['Course C', 30],
    ]);

    const rows = buildLessonRows(fixture, titleToCourseId);

    expect(rows).to.deep.equal([
      {
        id: 'a-1',
        course_id: 10,
        title: 'Lesson A1',
        description: null,
        exercise_count: 1,
      },
      {
        id: 'b-1',
        course_id: 20,
        title: 'Lesson B1',
        description: null,
        exercise_count: 0,
      },
    ]);
  });

  it('buildLessonRows should throw if a course ID cannot be resolved', () => {
    const titleToCourseId = new Map([['Course A', 10]]);

    expect(() => buildLessonRows(fixture, titleToCourseId)).to.throw(
      'Unable to resolve course_id for course: Course B'
    );
  });

  it('buildSectionRows should map section content and apply null/empty defaults', () => {
    const rows = buildSectionRows(fixture);

    expect(rows).to.deep.equal([
      {
        lesson_id: 'a-1',
        heading: 'Section A',
        image: null,
        paragraphs: ['paragraph-1'],
        list: [],
      },
      {
        lesson_id: 'a-1',
        heading: 'Chart image',
        image: '/images/example.png',
        paragraphs: [],
        list: [],
      },
      {
        lesson_id: 'a-1',
        heading: 'Checklist',
        image: null,
        paragraphs: [],
        list: ['item-1'],
      },
    ]);
  });

  it('buildExerciseRows should map correctAnswer to correct_answer', () => {
    const rows = buildExerciseRows(fixture);

    expect(rows).to.deep.equal([
      {
        id: 'ex-a1',
        lesson_id: 'a-1',
        title: 'Exercise A1',
        type: 'multiple-choice',
        legend: 'Choose one',
        correct_answer: 'A',
      },
    ]);
  });

  it('buildExerciseDataRows should flatten candle data rows', () => {
    const rows = buildExerciseDataRows(fixture);

    expect(rows).to.deep.equal([
      { exercise_id: 'ex-a1', time: '2024-01-01', open: 1, close: 1, high: 2, low: 0 },
      { exercise_id: 'ex-a1', time: '2024-01-02', open: 2, close: 2, high: 3, low: 1 },
    ]);
  });

  it('buildExerciseOptionRows should flatten multiple-choice options', () => {
    const rows = buildExerciseOptionRows(fixture);

    expect(rows).to.deep.equal([
      { exercise_id: 'ex-a1', value: 'A', label: 'Option A' },
      { exercise_id: 'ex-a1', value: 'B', label: 'Option B' },
    ]);
  });

  it('should generate deterministic lesson/exercise ids when source ids are missing', () => {
    const course = { title: 'Course Z' };
    const lesson = { title: 'Lesson Z1' };
    const exercise = { title: 'Exercise Z1' };

    const lessonId = getLessonId(course, lesson, 0);
    const sameLessonId = getLessonId(course, lesson, 0);
    const exerciseId = getExerciseId(course, lesson, exercise, 0);
    const sameExerciseId = getExerciseId(course, lesson, exercise, 0);

    expect(lessonId).to.match(/^lsn_[a-f0-9]{16}$/);
    expect(exerciseId).to.match(/^ex_[a-f0-9]{16}$/);
    expect(sameLessonId).to.equal(lessonId);
    expect(sameExerciseId).to.equal(exerciseId);
  });

  it('should skip data/options rows for exercises missing correctAnswer', () => {
    const noAnswerFixture = [
      {
        title: 'Course NA',
        lessons: [
          {
            title: 'Lesson NA1',
            sections: [
              {
                type: 'exercise',
                content: {
                  title: 'Invalid Exercise',
                  type: 'multiple-choice',
                  options: [{ value: 'A', label: 'A' }],
                  data: [{ time: '2024-01-01', open: 1, high: 1, low: 1, close: 1 }],
                },
              },
            ],
          },
        ],
      },
    ];

    expect(buildExerciseRows(noAnswerFixture)).to.deep.equal([]);
    expect(buildExerciseDataRows(noAnswerFixture)).to.deep.equal([]);
    expect(buildExerciseOptionRows(noAnswerFixture)).to.deep.equal([]);
  });
});
