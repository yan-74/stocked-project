import express from 'express';
import supabase from '../config/supabase.mjs';

const router = express.Router();

//get all courses and their lessons
router.get('/', async(req, res) => {
    try {
        //fetch all courses
        const { data: courseRows, error: coursesError } = await supabase
            .from('courses')
            .select('id, title, description, difficulty, lesson_count')
            .order('id', { ascending: true });
        if (coursesError) return res.status(400).json({ error: coursesError.message });

        const courseIds = (courseRows ?? []).map((course) => course.id);

        //if courses exist, retrieve all lessons in the list of course ids
        let lessonRows = [];
        if (courseIds.length > 0){
          const { data, error } = await supabase
            .from('lessons')
            .select('id, course_id, title')
            .order('id', { ascending: true });
          if(error){
            throw error;
          }
          lessonRows = data;
        }

        const lessonsByCourseId = new Map();
        for (const lesson of lessonRows){
          //list contains id and title of lesson
          const list = lessonsByCourseId.get(lesson.course_id) ?? [];
          list.push({ id: lesson.id, title: lesson.title });
          //lessonsByCourseId maps course_id to each list
          lessonsByCourseId.set(lesson.course_id, list);
        }

        //map each course to a list of lessons taken from lessonsByCourseId
        const courses = (courseRows ?? []).map((course) => ({
          ...course,
          lessons: lessonsByCourseId.get(course.id) ?? []
        }));

        res.status(200).json({ courses: courses });
    } catch (err) {
        console.error('Failed to fetch courses catalog', err.message || err);
        res.status(500).json({ error: 'Failed to fetch courses' });
    }
});

//get a single course and its lessons
router.get('/:courseId', async(req, res) => {
  const courseId = Number(req.params.courseId)  
  if (!Number.isInteger(courseId) || courseId <= 0) {
    return res.status(400).json({ error: 'Invalid courseId' });
  }

  try {
    const { data: courseRow, error: courseError } = await supabase
      .from('courses')
      .select('id, title, description, difficulty, lesson_count')
      .eq('id', courseId)
      .single();
    if (courseError || !courseRow) return res.status(400).json({ error: 'Course not found' });

    const { data: lessonRows, error: lessonsError } = await supabase
      .from('lessons')
      .select('id, title')
      .eq('course_id', courseId)
      .order('id', { ascending: true });
    if(lessonsError){
      throw lessonsError;
    }
    
    return res.status(200).json({
      course: {
        ...courseRow,
        lessons: lessonRows ?? []
      }
    });
  } catch (err) {
      console.error('Failed to fetch courses catalog', err.message || err);
      res.status(500).json({ error: 'Failed to fetch courses' });
  }
});

export default router;
