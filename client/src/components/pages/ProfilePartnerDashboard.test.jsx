import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { MemoryRouter } from 'react-router-dom';

import Profile from './Profile';
import { supabase } from '../../supabaseClient';

const mockAuth = {
  user: { id: 'partner-1', email: 'partner@test.dev' },
  session: { access_token: 'token-1' },
  initializing: false,
  isLoggedIn: true,
  isPartner: true,
};

let requestRows;
let learnerRows;

vi.mock('../../auth/useAuth', () => ({
  useAuth: () => mockAuth,
}));

vi.mock('../../context/vizContext', () => ({
  useVizOptions: () => ({
    vizOptions: null,
    setVizOptions: vi.fn(),
  }),
}));

vi.mock('../../auth/badges', () => ({
  BADGES: [],
}));

vi.mock('../../supabaseClient', () => {
  const from = vi.fn();

  return {
    supabase: {
      from,
      storage: {
        from: () => ({
          getPublicUrl: () => ({ data: { publicUrl: '' } }),
        }),
      },
    },
  };
});

function makeJsonResponse(payload, ok = true, status = 200) {
  return {
    ok,
    status,
    json: async () => payload,
  };
}

describe('Profile partner dashboard', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllEnvs();

    requestRows = [
      {
        id: 101,
        status: 'requested',
        learner: { username: 'learner_one' },
      },
    ];

    learnerRows = [
      {
        learner_id: 'learner-2',
        status: 'approved',
        learner: { username: 'approved_learner' },
        progress: { progress_pct: 50, completed_items: 1, total_items: 2 },
      },
    ];

    supabase.from.mockImplementation((table) => {
      if (table === 'profiles') {
        return {
          select: () => ({
            eq: () => ({
              maybeSingle: async () => ({
                data: {
                  id: 'partner-1',
                  username: 'Partner User',
                  avatar_url: null,
                  created_at: '2026-01-01T00:00:00Z',
                  badges: [],
                  account_type: 'partner',
                  is_partner: true,
                  bio: null,
                },
                error: null,
              }),
            }),
          }),
        };
      }

      throw new Error(`Unexpected supabase table: ${table}`);
    });

    globalThis.fetch = vi.fn().mockImplementation((url, options = {}) => {
      const method = options.method || 'GET';

      if (url === '/api/create-course/my-courses' && method === 'GET') {
        return Promise.resolve(
          makeJsonResponse({
            courses: [
              {
                id: 7,
                title: 'Partner Course',
                difficulty: 'Beginner',
                description: 'Community course',
                lesson_count: 2,
              },
            ],
          })
        );
      }

      if (url === '/api/course-access/partner/courses/7/requests' && method === 'GET') {
        return Promise.resolve(makeJsonResponse({ requests: requestRows }));
      }

      if (url === '/api/course-access/partner/courses/7/learners-progress' && method === 'GET') {
        return Promise.resolve(
          makeJsonResponse({
            totals: { requested: requestRows.length, approved: 1, denied: 0, revoked: 0 },
            learners: learnerRows,
          })
        );
      }

      if (url === '/api/course-access/101/approve' && method === 'POST') {
        requestRows = [];
        return Promise.resolve(makeJsonResponse({ request: { id: 101, status: 'approved' } }));
      }

      return Promise.resolve(makeJsonResponse({ error: `Unhandled ${method} ${url}` }, false, 500));
    });
  });

  afterEach(() => {
    cleanup();
  });

  it('renders partner learner dashboard and refreshes after approve', async () => {
    render(
      <MemoryRouter initialEntries={['/profile']}>
        <Profile />
      </MemoryRouter>
    );

    expect(await screen.findByText('Learner Access Dashboard')).toBeInTheDocument();
    expect(await screen.findByRole('link', { name: 'Open Partner Course' })).toHaveAttribute('href', '/courses/7');
    expect(await screen.findByText('learner_one')).toBeInTheDocument();
    expect(await screen.findByText('approved_learner')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Approve' }));

    await waitFor(() => {
      expect(globalThis.fetch).toHaveBeenCalledWith(
        '/api/course-access/101/approve',
        expect.objectContaining({ method: 'POST' })
      );
    });

    expect(await screen.findByText('No pending access requests.')).toBeInTheDocument();
  });

  it('hides partner learner dashboard when feature flag is disabled', async () => {
    vi.stubEnv('VITE_ENABLE_PARTNER_COURSE_ACCESS', 'false');

    render(
      <MemoryRouter initialEntries={['/profile']}>
        <Profile />
      </MemoryRouter>
    );

    expect(await screen.findByText('My Courses')).toBeInTheDocument();
    await waitFor(() => {
      expect(screen.queryByText('Learner Access Dashboard')).not.toBeInTheDocument();
    });
  });
});
