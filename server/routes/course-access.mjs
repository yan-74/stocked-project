import express from 'express';
import supabase from '../config/supabase.mjs';
import { ensureAuth } from '../middleware/ensure-auth.mjs';

const router = express.Router();

router.use(ensureAuth);

function parsePositiveInt(value) {
  const num = Number(value);
  return Number.isInteger(num) && num > 0 ? num : null;
}

function normalizeAccountType(input) {
  return typeof input === 'string' ? input.trim().toLowerCase() : '';
}

function isTruthyPartnerFlag(input) {
  return input === true || (typeof input === 'string' && input.trim().toLowerCase() === 'true');
}

function isPartnerProfile(profile) {
  return normalizeAccountType(profile?.account_type) === 'partner'
    || isTruthyPartnerFlag(profile?.is_partner);
}

async function getCommunityPartnerCourse(courseId) {
  const { data: course, error: courseError } = await supabase
    .from('courses')
    .select('id, title, source, created_by')
    .eq('id', courseId)
    .maybeSingle();

  if (courseError) {
    throw courseError;
  }

  if (!course) {
    return { error: 'Course not found', status: 404 };
  }

  if (course.source !== 'community' || !course.created_by) {
    return { error: 'Access requests are only available for partner community courses', status: 400 };
  }

  const { data: partnerProfile, error: partnerError } = await supabase
    .from('profiles')
    .select('id, account_type, is_partner')
    .eq('id', course.created_by)
    .maybeSingle();

  if (partnerError) {
    throw partnerError;
  }

  if (!isPartnerProfile(partnerProfile)) {
    return { error: 'Course owner is not a partner account', status: 400 };
  }

  return { course };
}

router.post('/:courseId/request', async (req, res) => {
  const courseId = parsePositiveInt(req.params.courseId);
  const learnerId = req.user?.id;

  if (!learnerId) {
    return res.status(401).json({ error: 'Unauthorized' });
  }

  if (!courseId) {
    return res.status(400).json({ error: 'Invalid courseId' });
  }

  try {
    const { course, error, status } = await getCommunityPartnerCourse(courseId);
    if (!course) {
      return res.status(status).json({ error });
    }

    if (course.created_by === learnerId) {
      return res.status(400).json({ error: 'You cannot request access to your own course' });
    }

    const nowIso = new Date().toISOString();

    const { data: accessRequest, error: requestError } = await supabase
      .from('course_access_requests')
      .upsert(
        {
          course_id: course.id,
          learner_id: learnerId,
          partner_id: course.created_by,
          status: 'requested',
          requested_at: nowIso,
          reviewed_at: null,
          reviewed_by: null,
          decision_note: null,
        },
        { onConflict: 'course_id,learner_id' }
      )
      .select('id, course_id, learner_id, partner_id, status, requested_at, reviewed_at, reviewed_by, decision_note, created_at, updated_at')
      .single();

    if (requestError) {
      throw requestError;
    }

    return res.status(200).json({ request: accessRequest });
  } catch (err) {
    console.error('Failed to request course access', err.message || err);
    return res.status(500).json({ error: 'Failed to request course access' });
  }
});

router.get('/my-requests', async (req, res) => {
  const learnerId = req.user?.id;

  if (!learnerId) {
    return res.status(401).json({ error: 'Unauthorized' });
  }

  try {
    const { data: requestRows, error: requestError } = await supabase
      .from('course_access_requests')
      .select('id, course_id, learner_id, partner_id, status, requested_at, reviewed_at, reviewed_by, decision_note, created_at, updated_at')
      .eq('learner_id', learnerId)
      .order('updated_at', { ascending: false });

    if (requestError) {
      throw requestError;
    }

    const requests = requestRows ?? [];
    if (requests.length === 0) {
      return res.status(200).json({ requests: [] });
    }

    const courseIds = [...new Set(requests.map((item) => item.course_id))];
    const partnerIds = [...new Set(requests.map((item) => item.partner_id))];

    const [{ data: courseRows, error: courseError }, { data: partnerRows, error: partnerError }] = await Promise.all([
      supabase
        .from('courses')
        .select('id, title, difficulty, lesson_count')
        .in('id', courseIds),
      supabase
        .from('profiles')
        .select('id, username, avatar_url')
        .in('id', partnerIds),
    ]);

    if (courseError || partnerError) {
      throw courseError || partnerError;
    }

    const courseById = new Map((courseRows ?? []).map((course) => [course.id, course]));
    const partnerById = new Map((partnerRows ?? []).map((profile) => [profile.id, profile]));

    const payload = requests.map((item) => ({
      ...item,
      course: courseById.get(item.course_id) ?? null,
      partner: partnerById.get(item.partner_id) ?? null,
    }));

    return res.status(200).json({ requests: payload });
  } catch (err) {
    console.error('Failed to fetch learner access requests', err.message || err);
    return res.status(500).json({ error: 'Failed to fetch learner access requests' });
  }
});

router.get('/:courseId/status', async (req, res) => {
  const courseId = parsePositiveInt(req.params.courseId);
  const learnerId = req.user?.id;

  if (!learnerId) {
    return res.status(401).json({ error: 'Unauthorized' });
  }

  if (!courseId) {
    return res.status(400).json({ error: 'Invalid courseId' });
  }

  try {
    const { course, error, status } = await getCommunityPartnerCourse(courseId);
    if (!course) {
      return res.status(status).json({ error });
    }

    const { data: requestRow, error: requestError } = await supabase
      .from('course_access_requests')
      .select('id, course_id, learner_id, partner_id, status, requested_at, reviewed_at, reviewed_by, decision_note, created_at, updated_at')
      .eq('course_id', course.id)
      .eq('learner_id', learnerId)
      .maybeSingle();

    if (requestError) {
      throw requestError;
    }

    return res.status(200).json({
      status: requestRow?.status ?? 'not_requested',
      request: requestRow ?? null,
    });
  } catch (err) {
    console.error('Failed to fetch course access status', err.message || err);
    return res.status(500).json({ error: 'Failed to fetch course access status' });
  }
});

export default router;