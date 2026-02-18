import express from 'express';
import supabase from '../config/supabase.mjs';

const router = express.Router();

// Fetch progress for a course
router.get('/course/:courseId', async (req, res) => {
    const { courseId } = req.params;
    const userId = req.user.id; // Assuming user ID is available in req.user

    try {
        const { data, error } = await supabase
            .from('users_courses')
            .select('progress')
            .eq('course_id', courseId)
            .eq('user_id', userId)
            .single();

        if (error) return res.status(400).json({ error: error.message });

        res.status(200).json({ progress: data.progress });
    } catch (err) {
        res.status(500).json({ error: 'Failed to fetch course progress' });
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