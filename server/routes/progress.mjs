import express from 'express';
import supabase from '../config/supabase.mjs';
import { ensureAuth } from '../middleware/ensure-auth.mjs';
import { streakService } from '../services/streak.mjs';
import {
    hasApprovedCourseAccess,
    resolveCourseIdFromExerciseId,
    resolveCourseIdFromLessonId,
} from '../services/course-access-guard.mjs';
import { isPartnerCourseAccessEnabled } from '../config/feature-flags.mjs';

const router = express.Router();

// apply to all progress routes
router.use(ensureAuth);

function recordLessonActivity(userId) {
    void streakService.recordUserActivity(userId, 'lesson').catch((error) => {
        console.error(`[progress] Failed to record lesson activity for user=${userId}: ${error.message}`);
    });
}

async function enforceWriteAccessForCourse(userId, courseId) {
    if (!isPartnerCourseAccessEnabled()) {
        return null;
    }

    const access = await hasApprovedCourseAccess(userId, Number(courseId));

    if (access.allowed) {
        return null;
    }

    if (access.reason === 'course_not_found') {
        return { status: 400, body: { error: 'Course not found' } };
    }

    if (access.reason === 'auth_required') {
        return { status: 401, body: { error: 'Unauthorized' } };
    }

    return {
        status: 403,
        body: { error: 'Access request must be approved before updating progress for this course' },
    };
}

// Helper: compute course progress based on lesson visits (for course 1)
async function computeCourseProgressByLessonVisits(userId, courseId) {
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

    // 2) fetch user's visited lessons
    const { data: visitedLessons, error: visitErr } = await supabase
        .from('users_lessons')
        .select('lesson_id')
        .eq('user_id', userId)
        .in('lesson_id', lessonIds);

    if (visitErr) throw visitErr;

    const visitedLessonIds = new Set((visitedLessons || []).map(v => v.lesson_id));

    // per-lesson visited status
    const lessonProgress = lessons.map((lesson) => {
        const isVisited = visitedLessonIds.has(lesson.id);
        return {
            lesson_id: lesson.id,
            title: lesson.title,
            visited: isVisited,
            exercise_count: 0, // visit-based, no exercises
            completed_exercises: 0,
            progress_pct: isVisited ? 100 : 0,
        };
    });

    const totalLessons = lessons.length;
    const visitedCount = visitedLessonIds.size;
    const progressPct = totalLessons === 0 ? 0 : Math.round((visitedCount / totalLessons) * 100);

    return {
        course_id: courseIdInt,
        total_exercises: totalLessons,
        completed_exercises: visitedCount,
        progress_pct: progressPct,
        lessons: lessonProgress,
    };
}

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

// Helper: compute hybrid progress for course 2 (Liquidity Foundations)
// - Lesson "1-3" (Equilibrium): tracked by visit
// - Lessons "1-1", "1-2": tracked by exercise completion
async function computeHybridCourseProgress(userId, courseId) {
    const courseIdInt = Number(courseId);

    // 1) fetch lessons for course
    const { data: lessons, error: lessonsErr } = await supabase
        .from('lessons')
        .select('id, title')
        .eq('course_id', courseIdInt);

    if (lessonsErr) throw lessonsErr;

    if (!lessons || lessons.length === 0) {
        return {
            course_id: courseIdInt,
            total_exercises: 0,
            completed_exercises: 0,
            progress_pct: 0,
            lessons: [],
        };
    }

    const lessonIds = lessons.map((l) => l.id);

    // 2) fetch exercises for lessons with exercises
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

    // 3) fetch user progress for exercises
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

    // 4) fetch visited lessons
    const { data: visitedLessons, error: visitErr } = await supabase
        .from('users_lessons')
        .select('lesson_id')
        .eq('user_id', userId)
        .in('lesson_id', lessonIds);

    if (visitErr) throw visitErr;

    const visitedLessonIds = new Set((visitedLessons || []).map(v => v.lesson_id));

    // 5) compute progress for each lesson
    let totalItems = 0;
    let completedItems = 0;

    const lessonProgress = lessons.map((lesson) => {
        const lessonExerciseCount = exercisesByLesson[lesson.id] || 0;

        // Equilibrium lesson: visit-based (check by title since DB uses UUID IDs)
        if (lesson.title === 'Equilibrium') {
            totalItems += 1;
            const isVisited = visitedLessonIds.has(lesson.id);
            if (isVisited) completedItems += 1;

            return {
                lesson_id: lesson.id,
                title: lesson.title,
                visited: isVisited,
                exercise_count: 0, // visit-based, no exercises
                completed_exercises: 0,
                progress_pct: isVisited ? 100 : 0,
            };
        }

        // Break of Structure & Liquidity lessons: exercise-based
        totalItems += lessonExerciseCount;
        const completedInLesson = (exercises || [])
            .filter((e) => e.lesson_id === lesson.id && completedExerciseSet.has(e.id)).length;
        completedItems += completedInLesson;

        const progress_pct = lessonExerciseCount === 0 ? 0 : Math.round((completedInLesson / lessonExerciseCount) * 100);

        return {
            lesson_id: lesson.id,
            title: lesson.title,
            exercise_count: lessonExerciseCount,
            completed_exercises: completedInLesson,
            progress_pct,
        };
    });

    const progressPct = totalItems === 0 ? 0 : Math.round((completedItems / totalItems) * 100);

    return {
        course_id: courseIdInt,
        total_exercises: totalItems,
        completed_exercises: completedItems,
        progress_pct: progressPct,
        lessons: lessonProgress,
    };
}

async function computeProgressForCourse(userId, courseId) {
    const courseIdInt = Number(courseId);
    if (courseIdInt === 1) {
        return computeCourseProgressByLessonVisits(userId, courseIdInt);
    }
    if (courseIdInt === 2) {
        return computeHybridCourseProgress(userId, courseIdInt);
    }
    return computeCourseProgress(userId, courseIdInt);
}

async function syncCourseProgressRecord(userId, courseId) {
    try {
        const progress = await computeProgressForCourse(userId, courseId);
        const progressPct = Number(progress?.progress_pct ?? 0);

        await supabase
            .from('users_courses')
            .upsert({
                user_id: userId,
                course_id: Number(courseId),
                progress: Number.isFinite(progressPct) ? progressPct : 0,
            });
    } catch (error) {
        console.warn(`[progress] Failed to sync users_courses for user=${userId} course=${courseId}: ${error.message || error}`);
    }
}

// Fetch progress for a course
router.get('/course/:courseId', async (req, res) => {
    const { courseId } = req.params;
    const userId = req.user?.id; // Assuming user ID is available in req.user

    if (!userId) return res.status(401).json({ error: 'Unauthorized' });

    try {
        // Use different tracking methods based on course:
        // Course 1: all lessons tracked by visits
        // Course 2: hybrid (lesson 1-3 by visit, others by exercises)
        // Other courses: exercise-based tracking
        let progress;
        if (Number(courseId) === 1) {
            progress = await computeCourseProgressByLessonVisits(userId, courseId);
        } else if (Number(courseId) === 2) {
            progress = await computeHybridCourseProgress(userId, courseId);
        } else {
            progress = await computeCourseProgress(userId, courseId);
        }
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

        // Compute progress for each course with appropriate tracking method
        const progressPromises = courses.map((course) => {
            const courseId = Number(course.id);
            if (courseId === 1) {
                return computeCourseProgressByLessonVisits(userId, course.id);
            } else if (courseId === 2) {
                return computeHybridCourseProgress(userId, course.id);
            } else {
                return computeCourseProgress(userId, course.id);
            }
        });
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
        const courseId = await resolveCourseIdFromExerciseId(exerciseId);
        if (!courseId) {
            return res.status(400).json({ error: 'Exercise not found' });
        }

        const accessError = await enforceWriteAccessForCourse(userId, courseId);
        if (accessError) {
            return res.status(accessError.status).json(accessError.body);
        }

        const { data, error } = await supabase
            .from('users_exercises')
            .upsert({
                user_id: userId,
                exercise_id: exerciseId,
                progress,
            });

        if (error) return res.status(400).json({ error: error.message });

        recordLessonActivity(userId);
        await syncCourseProgressRecord(userId, courseId);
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
        const accessError = await enforceWriteAccessForCourse(userId, courseId);
        if (accessError) {
            return res.status(accessError.status).json(accessError.body);
        }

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

// Mark a lesson as visited
router.post('/lesson/:lessonId/visit', async (req, res) => {
    const { lessonId } = req.params;
    const userId = req.user.id;

    try {
        const courseId = await resolveCourseIdFromLessonId(lessonId);
        if (!courseId) {
            return res.status(400).json({ error: 'Lesson not found' });
        }

        const accessError = await enforceWriteAccessForCourse(userId, courseId);
        if (accessError) {
            return res.status(accessError.status).json(accessError.body);
        }

        const { data, error } = await supabase
            .from('users_lessons')
            .upsert({
                user_id: userId,
                lesson_id: lessonId,
                visited: true,
                visited_at: new Date().toISOString(),
            }, {
                onConflict: 'user_id,lesson_id'
            });

        if (error) return res.status(400).json({ error: error.message });

        recordLessonActivity(userId);
        await syncCourseProgressRecord(userId, courseId);
        res.status(200).json({ message: 'Lesson marked as visited', data });
    } catch (err) {
        console.error('Failed to mark lesson as visited', err);
        res.status(500).json({ error: 'Failed to mark lesson as visited' });
    }
});

// Reset all progress (delete all user progress data)
router.post('/reset', async (req, res) => {
    const userId = req.user.id;

    if (!userId) return res.status(401).json({ error: 'Unauthorized' });

    try {
        // Delete all exercise progress
        const { error: exerciseError } = await supabase
            .from('users_exercises')
            .delete()
            .eq('user_id', userId);

        if (exerciseError) throw exerciseError;

        // Delete all lesson visits
        const { error: lessonError } = await supabase
            .from('users_lessons')
            .delete()
            .eq('user_id', userId);

        if (lessonError) throw lessonError;

        // Delete all course progress records
        const { error: courseError } = await supabase
            .from('users_courses')
            .delete()
            .eq('user_id', userId);

        if (courseError) throw courseError;

        // Reset badges to empty (all badges are course-earned)
        const { error: badgeError } = await supabase
            .from('profiles')
            .update({ badges: [] })
            .eq('id', userId);

        if (badgeError) throw badgeError;

        res.status(200).json({ message: 'All progress reset successfully' });
    } catch (err) {
        console.error('Failed to reset progress', err);
        res.status(500).json({ error: 'Failed to reset progress' });
    }
});

export default router;