import { useCallback, useEffect, useState } from 'react';
import { useAuth } from '../auth/useAuth';

const API_BASE = '/api/progress';

export function useProgress(courseId) {
  const { session } = useAuth();
  const [courseProgress, setCourseProgress] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  const fetchProgress = useCallback(async () => {
    if (!session?.access_token || !courseId) return;
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`${API_BASE}/course/${courseId}`, {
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
  }, [session, courseId]);

  useEffect(() => {
    fetchProgress();
  }, [fetchProgress]);

  const markExerciseComplete = useCallback(
    async (exerciseId) => {
      if (!session?.access_token || !exerciseId) return;
      try {
        await fetch(`${API_BASE}/exercise/${exerciseId}`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${session.access_token}`,
          },
          body: JSON.stringify({ progress: 100 }),
        });
        await fetchProgress();
      } catch (err) {
        console.error('markExerciseComplete', err);
        throw err;
      }
    },
    [session, fetchProgress]
  );

  return { courseProgress, loading, error, fetchProgress, markExerciseComplete };
}

export default useProgress;
