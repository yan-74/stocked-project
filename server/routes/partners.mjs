import express from 'express';
import supabase from '../config/supabase.mjs';

const router = express.Router();

// Matches the dual-check pattern used in courses.mjs and create-course.mjs.
function normalizeAccountType(input) {
  return typeof input === 'string' ? input.trim().toLowerCase() : '';
}

function isTruthyPartnerFlag(input) {
  return input === true || (typeof input === 'string' && input.trim().toLowerCase() === 'true');
}

function isPartnerProfile(profile) {
  return normalizeAccountType(profile.account_type) === 'partner'
    || isTruthyPartnerFlag(profile.is_partner);
}

// GET /api/partners
// Public endpoint — returns all partner educators with their community courses
// and aggregate stats for the Partner Hub page.
router.get('/', async (_req, res) => {
  try {
    // Fetch all profiles that are partners, sorted by username for stable ordering.
    const { data: profiles, error: profilesError } = await supabase
      .from('profiles')
      .select('id, username, avatar_url, bio, account_type, is_partner')
      .order('username', { ascending: true });

    if (profilesError) {
      throw profilesError;
    }

    // Filter to confirmed partners using the same dual-check the rest of the app uses.
    const partnerProfiles = (profiles || []).filter(isPartnerProfile);

    if (partnerProfiles.length === 0) {
      return res.status(200).json({
        partners: [],
        stats: { partner_count: 0, course_count: 0, lesson_count: 0 },
      });
    }

    // Collect partner IDs for the courses query.
    const partnerIds = partnerProfiles.map((p) => p.id);

    // Fetch all community courses created by any partner, newest first.
    const { data: courses, error: coursesError } = await supabase
      .from('courses')
      .select('id, title, difficulty, lesson_count, created_by, created_at')
      .in('created_by', partnerIds)
      .eq('source', 'community')
      .order('created_at', { ascending: false });

    if (coursesError) {
      throw coursesError;
    }

    // Group courses by the partner who created them.
    const coursesByPartner = {};
    for (const course of courses || []) {
      if (!coursesByPartner[course.created_by]) {
        coursesByPartner[course.created_by] = [];
      }
      coursesByPartner[course.created_by].push({
        id: course.id,
        title: course.title,
        difficulty: course.difficulty,
        lesson_count: course.lesson_count,
      });
    }

    // Shape the response: each partner includes their nested courses array.
    const partners = partnerProfiles.map((profile) => ({
      id: profile.id,
      username: profile.username,
      avatar_url: profile.avatar_url,
      bio: profile.bio,
      courses: coursesByPartner[profile.id] || [],
    }));

    // Aggregate stats from the data we already have.
    const allCourses = courses || [];
    const stats = {
      partner_count: partners.length,
      course_count: allCourses.length,
      lesson_count: allCourses.reduce((sum, c) => sum + (c.lesson_count || 0), 0),
    };

    return res.status(200).json({ partners, stats });
  } catch (error) {
    console.error('Error fetching partners:', error);
    return res.status(500).json({ error: 'Failed to load partners' });
  }
});

export default router;
