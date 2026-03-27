import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { MemoryRouter, Route, Routes } from 'react-router-dom';

import Lesson from './Lesson';

vi.mock('../Visualizers/BT-Visualizer.jsx', () => ({
  default: function MockVisualizer() {
    return <div data-testid="bt-viz-mock" />;
  }
}));

vi.mock('../../hooks/useProgress', () => ({
  useProgress: () => ({
    markExerciseComplete: vi.fn()
  })
}));

vi.mock('../../auth/useAuth', () => ({
  useAuth: () => ({
    session: null,
  }),
}));

vi.mock('../../context/BadgeContext', () => ({
  useBadges: () => ({
    checkAndAwardBadge: vi.fn()
  })
}));

vi.mock('../CommentSection.jsx', () => ({
  default: function MockCommentSection({ lessonId }) {
    return <div data-testid="lesson-comment-section">{lessonId}</div>;
  }
}));

describe('Lesson page comment wiring', () => {
  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  it('passes current lesson id to CommentSection', async () => {
    globalThis.fetch = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({
        lesson: {
          id: '1-2',
          title: 'Liquidity',
          course_title: 'Liquidity Foundations',
          sections: [],
          exercises: [],
        },
      }),
    });

    render(
      <MemoryRouter initialEntries={['/courses/1/1-2']}>
        <Routes>
          <Route path="/courses/:courseId/:lessonId" element={<Lesson />} />
        </Routes>
      </MemoryRouter>
    );

    const commentEl = await screen.findByTestId('lesson-comment-section');
    expect(commentEl).toHaveTextContent('1-2');
  });
});
