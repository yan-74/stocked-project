import { useCallback, useEffect, useState } from 'react';
import { useAuth } from '../auth/useAuth';
import { requestStreakRefresh } from '../utils/streakRefresh';

const API_BASE = '/api/progress';

export function useProgress(courseId, courseTitle) {
  const { session } = useAuth();
  const [courseProgress, setCourseProgress] = useState(null);
  const [allCourseProgress, setAllCourseProgress] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  const fetchProgress = useCallback(async () => {
    if (!session?.access_token || !courseId) return;
    setLoading(true);
    setError(null);
    try {
      console.log("fetchProgres hook triggered");
      const url = new URL(`${API_BASE}/course/${courseId}`, window.location.origin);
      if (courseTitle) url.searchParams.set('title', courseTitle);

      const res = await fetch(url.toString(), {
        headers: { Authorization: `Bearer ${session.access_token}` },
      });
      if (!res.ok) throw new Error(`${res.status} ${res.statusText}`);
      const json = await res.json();
      setCourseProgress(json.progress ?? null);
    } catch (err) {
      console.error('useProgress.fetchProgress', err);
      setError(err);
    } finally {
      setLoading(false);
    }
  }, [session, courseId, courseTitle]);

  useEffect(() => {
    fetchProgress();
  }, [fetchProgress]);

  const fetchAllProgress = useCallback(async () => {
    if (!session?.access_token) return;
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`${API_BASE}/courses`, {
        headers: { Authorization: `Bearer ${session.access_token}` },
      });
      if (!res.ok) throw new Error(`${res.status} ${res.statusText}`);
      const json = await res.json();
      setAllCourseProgress(json.progress ?? null);
    } catch (err) {
      console.error('fetchAllProgress', err);
      setError(err);
    } finally {
      setLoading(false);
    }
  }, [session]);

  useEffect(() => {
    fetchAllProgress();
  }, [fetchAllProgress]);

  const markExerciseComplete = useCallback(
    async (exerciseId) => {
      if (!session?.access_token || !exerciseId) return;
      try {
        const response = await fetch(`${API_BASE}/exercise/${exerciseId}`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${session.access_token}`,
          },
          body: JSON.stringify({ progress: 100 }),
        });

        if (!response.ok) {
          throw new Error(`Failed to update exercise progress (${response.status})`);
        }

        requestStreakRefresh({ includeDelayed: true });
        await fetchProgress();
      } catch (err) {
        console.error('markExerciseComplete', err);
        throw err;
      }
    },
    [session, fetchProgress]
  );

  const markLessonVisited = useCallback(
    async (lessonId) => {
      if (!session?.access_token || !lessonId) return;
      try {
        const response = await fetch(`${API_BASE}/lesson/${lessonId}/visit`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${session.access_token}`,
          },
        });

        if (!response.ok) {
          throw new Error(`Failed to mark lesson as visited (${response.status})`);
        }

        requestStreakRefresh({ includeDelayed: true });
        await fetchProgress();
      } catch (err) {
        console.error('markLessonVisited', err);
        throw err;
      }
    },
    [session, fetchProgress]
  );

  return { courseProgress, allCourseProgress, loading, error, fetchProgress, markExerciseComplete, markLessonVisited };
}

export default useProgress;
