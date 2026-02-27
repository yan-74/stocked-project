import express from 'express';
import supabase from '../config/supabase.mjs';

const router = express.Router();

// Simple auth middleware for progress routes
async function ensureAuth(req, res, next) {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
        return res.status(401).json({ error: 'Missing or invalid Authorization header' });
    }

    const token = authHeader.split(' ')[1];
    try {
        // Prefer using Supabase auth helper when available (production). In test or
        // legacy environments `supabase.auth` may be undefined, so fall back to
        // treating the Bearer token as the user id (tests pass 'test-token').
        if (supabase && supabase.auth && typeof supabase.auth.getUser === 'function') {
            const { data, error } = await supabase.auth.getUser(token);
            if (error || !data?.user) {
                return res.status(401).json({ error: 'Invalid auth token' });
            }
            req.user = data.user;
        } else {
            // Fallback for test/legacy: treat token as user id
            req.user = { id: token };
        }
        next();
    } catch (err) {
        console.error('ensureAuth error', err);
        return res.status(500).json({ error: 'Auth verification failed' });
    }
}

// apply to all progress routes
router.use(ensureAuth);

// Helper: compute course progress for a user
// Uses: lessons -> exercises -> users_exercises
// A user's exercise is considered "completed" when their `progress` value is > 0.
async function computeCourseProgress(userId, courseId) {
    // courseId in DB is integer (courses.id)
    const courseIdInt = Number(courseId);

    // 1) fetch lessons for course
    const { data: lessons, error: lessonsErr } = await supabase
        .from('lessons')
        .select('id, title')
        .eq('course_id', courseIdInt);

    if (lessonsErr) throw lessonsErr;

    const lessonIds = (lessons || []).map((l) => l.id);

    if (lessonIds.length === 0) {
        return {
            course_id: courseIdInt,
            total_exercises: 0,
            completed_exercises: 0,
            progress_pct: 0,
            lessons: [],
        };
    }

    // 2) fetch all exercises for these lessons
    const { data: exercises, error: exercisesErr } = await supabase
        .from('exercises')
        .select('id, lesson_id')
        .in('lesson_id', lessonIds);

    if (exercisesErr) throw exercisesErr;

    const exercisesByLesson = {};
    const allExerciseIds = [];
    for (const ex of (exercises || [])) {
        allExerciseIds.push(ex.id);
        exercisesByLesson[ex.lesson_id] = (exercisesByLesson[ex.lesson_id] || 0) + 1;
    }

    // 3) fetch user progress for these exercises
    let userProgressRows = [];
    if (allExerciseIds.length > 0) {
        const { data: upr, error: uprErr } = await supabase
            .from('users_exercises')
            .select('exercise_id, progress')
            .eq('user_id', userId)
            .in('exercise_id', allExerciseIds);

        if (uprErr) throw uprErr;
        userProgressRows = upr || [];
    }

    const completedExerciseSet = new Set(
        userProgressRows.filter((r) => Number(r.progress) > 0).map((r) => r.exercise_id)
    );

    // per-lesson completed counts
    const lessonProgress = lessons.map((lesson) => {
        const lessonExerciseCount = exercisesByLesson[lesson.id] || 0;
        const completedInLesson = (exercises || [])
            .filter((e) => e.lesson_id === lesson.id && completedExerciseSet.has(e.id)).length;

        const progress_pct = lessonExerciseCount === 0 ? 0 : Math.round((completedInLesson / lessonExerciseCount) * 100);

        return {
            lesson_id: lesson.id,
            title: lesson.title,
            exercise_count: lessonExerciseCount,
            completed_exercises: completedInLesson,
            progress_pct,
        };
    });

    const totalExercises = allExerciseIds.length;
    const totalCompleted = Array.from(completedExerciseSet).length;
    const progressPct = totalExercises === 0 ? 0 : Math.round((totalCompleted / totalExercises) * 100);

    return {
        course_id: courseIdInt,
        total_exercises: totalExercises,
        completed_exercises: totalCompleted,
        progress_pct: progressPct,
        lessons: lessonProgress,
    };
}

// Fetch progress for a course
router.get('/course/:courseId', async (req, res) => {
    const { courseId } = req.params;
    const userId = req.user?.id; // Assuming user ID is available in req.user

    if (!userId) return res.status(401).json({ error: 'Unauthorized' });

    try {
        const progress = await computeCourseProgress(userId, courseId);
        res.status(200).json({ progress });
    } catch (err) {
        console.error('Failed to compute course progress', err.message || err);
        res.status(500).json({ error: 'Failed to fetch course progress' });
    }
});

// Fetch progress for all courses
router.get('/courses', async (req, res) => {
    const userId = req.user?.id; // Assuming user ID is available in req.user
    if (!userId) return res.status(401).json({ error: 'Unauthorized' });

    try {
        // Fetch all courses
        const { data: courses, error: error } = await supabase
            .from('courses')
            .select('id');

        if (error) throw error;

        // Compute progress for each course
        const progressPromises = courses.map((course) => computeCourseProgress(userId, course.id));
        const progress = await Promise.all(progressPromises);

        res.status(200).json({ progress });
    } catch (err) {
        console.error('Failed to compute progress for all courses', err.message || err);
        res.status(500).json({ error: 'Failed to fetch progress for all courses' });
    }
});

// Fetch progress for an exercise
router.get('/exercise/:exerciseId', async (req, res) => {
    const { exerciseId } = req.params;
    const userId = req.user.id;

    try {
        const { data, error } = await supabase
            .from('users_exercises')
            .select('progress')
            .eq('exercise_id', exerciseId)
            .eq('user_id', userId)
            .single();

        if (error) return res.status(400).json({ error: error.message });

        res.status(200).json({ progress: data.progress });
    } catch (err) {
        res.status(500).json({ error: 'Failed to fetch exercise progress' });
    }
});

// Update progress for an exercise
router.post('/exercise/:exerciseId', async (req, res) => {
    const { exerciseId } = req.params;
    const { progress } = req.body;
    const userId = req.user.id;

    try {
        const { data, error } = await supabase
            .from('users_exercises')
            .upsert({
                user_id: userId,
                exercise_id: exerciseId,
                progress,
            });

        if (error) return res.status(400).json({ error: error.message });

        res.status(200).json({ message: 'Exercise progress updated', data });
    } catch (err) {
        res.status(500).json({ error: 'Failed to update exercise progress' });
    }
});

// Update progress for a course
router.post('/course/:courseId', async (req, res) => {
    const { courseId } = req.params;
    const { progress } = req.body;
    const userId = req.user.id;

    try {
        const { data, error } = await supabase
            .from('users_courses')
            .upsert({
                user_id: userId,
                course_id: courseId,
                progress,
            });

        if (error) return res.status(400).json({ error: error.message });

        res.status(200).json({ message: 'Course progress updated', data });
    } catch (err) {
        res.status(500).json({ error: 'Failed to update course progress' });
    }
});

export default router;