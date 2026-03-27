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

function userLooksLikePartner(user) {
  const accountType = normalizeAccountType(
    user?.user_metadata?.account_type ?? user?.app_metadata?.account_type
  );

  if (accountType === 'partner') {
    return true;
  }

  return isTruthyPartnerFlag(
    user?.user_metadata?.is_partner ?? user?.app_metadata?.is_partner
  );
}

async function ensurePartnerUser(user) {
  if (userLooksLikePartner(user)) {
    return true;
  }

  const { data: profile, error } = await supabase
    .from('profiles')
    .select('account_type, is_partner')
    .eq('id', user.id)
    .maybeSingle();

  if (error) {
    throw error;
  }

  return isPartnerProfile(profile);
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

router.get('/partner/courses/:courseId/requests', async (req, res) => {
  const courseId = parsePositiveInt(req.params.courseId);
  const partnerUserId = req.user?.id;

  if (!partnerUserId) {
    return res.status(401).json({ error: 'Unauthorized' });
  }

  if (!courseId) {
    return res.status(400).json({ error: 'Invalid courseId' });
  }

  try {
    const isPartner = await ensurePartnerUser(req.user);
    if (!isPartner) {
      return res.status(403).json({ error: 'Partner account required' });
    }

    const { course, error, status } = await getCommunityPartnerCourse(courseId);
    if (!course) {
      return res.status(status).json({ error });
    }

    if (course.created_by !== partnerUserId) {
      return res.status(403).json({ error: 'You can only manage requests for your own courses' });
    }

    const { data: requestRows, error: requestError } = await supabase
      .from('course_access_requests')
      .select('id, course_id, learner_id, partner_id, status, requested_at, reviewed_at, reviewed_by, decision_note, created_at, updated_at')
      .eq('course_id', course.id)
      .order('created_at', { ascending: false });

    if (requestError) {
      throw requestError;
    }

    const requests = requestRows ?? [];
    if (requests.length === 0) {
      return res.status(200).json({ requests: [] });
    }

    const learnerIds = [...new Set(requests.map((item) => item.learner_id))];

    const { data: learnerProfiles, error: learnersError } = await supabase
      .from('profiles')
      .select('id, username, avatar_url')
      .in('id', learnerIds);

    if (learnersError) {
      throw learnersError;
    }

    const learnersById = new Map((learnerProfiles ?? []).map((profile) => [profile.id, profile]));

    const payload = requests.map((item) => ({
      ...item,
      learner: learnersById.get(item.learner_id) ?? null,
    }));

    return res.status(200).json({ requests: payload });
  } catch (err) {
    console.error('Failed to fetch partner course access requests', err.message || err);
    return res.status(500).json({ error: 'Failed to fetch partner course access requests' });
  }
});

router.get('/partner/courses/:courseId/learners-progress', async (req, res) => {
  const courseId = parsePositiveInt(req.params.courseId);
  const partnerUserId = req.user?.id;

  if (!partnerUserId) {
    return res.status(401).json({ error: 'Unauthorized' });
  }

  if (!courseId) {
    return res.status(400).json({ error: 'Invalid courseId' });
  }

  try {
    const isPartner = await ensurePartnerUser(req.user);
    if (!isPartner) {
      return res.status(403).json({ error: 'Partner account required' });
    }

    const { course, error, status } = await getCommunityPartnerCourse(courseId);
    if (!course) {
      return res.status(status).json({ error });
    }

    if (course.created_by !== partnerUserId) {
      return res.status(403).json({ error: 'You can only view learners for your own courses' });
    }

    const { data: requestRows, error: requestError } = await supabase
      .from('course_access_requests')
      .select('learner_id, status, reviewed_at')
      .eq('course_id', course.id)
      .order('updated_at', { ascending: false });

    if (requestError) {
      throw requestError;
    }

    const requests = requestRows ?? [];
    const totals = {
      requested: requests.filter((item) => item.status === 'requested').length,
      approved: requests.filter((item) => item.status === 'approved').length,
      denied: requests.filter((item) => item.status === 'denied').length,
      revoked: requests.filter((item) => item.status === 'revoked').length,
    };

    if (requests.length === 0) {
      return res.status(200).json({
        course: {
          id: course.id,
          title: course.title,
        },
        totals,
        learners: [],
      });
    }

    const learnerIds = [...new Set(requests.map((item) => item.learner_id))];

    const [{ data: learnerProfiles, error: learnerError }, { data: lessonRows, error: lessonError }] = await Promise.all([
      supabase
        .from('profiles')
        .select('id, username, avatar_url')
        .in('id', learnerIds),
      supabase
        .from('lessons')
        .select('id')
        .eq('course_id', course.id),
    ]);

    if (learnerError || lessonError) {
      throw learnerError || lessonError;
    }

    const learnerById = new Map((learnerProfiles ?? []).map((profile) => [profile.id, profile]));
    const lessonIds = (lessonRows ?? []).map((lesson) => lesson.id);

    let totalItems = 0;
    const completedItemsByLearner = new Map();

    if (lessonIds.length > 0) {
      const { data: exerciseRows, error: exerciseError } = await supabase
        .from('exercises')
        .select('id, lesson_id')
        .in('lesson_id', lessonIds);

      if (exerciseError) {
        throw exerciseError;
      }

      const exerciseIds = (exerciseRows ?? []).map((exercise) => exercise.id);

      if (exerciseIds.length > 0) {
        totalItems = exerciseIds.length;

        const { data: progressRows, error: progressError } = await supabase
          .from('users_exercises')
          .select('user_id, exercise_id, progress')
          .in('user_id', learnerIds)
          .in('exercise_id', exerciseIds);

        if (progressError) {
          throw progressError;
        }

        for (const row of progressRows ?? []) {
          if (Number(row.progress) > 0) {
            const current = completedItemsByLearner.get(row.user_id) ?? 0;
            completedItemsByLearner.set(row.user_id, current + 1);
          }
        }
      } else {
        totalItems = lessonIds.length;

        const { data: visitRows, error: visitError } = await supabase
          .from('users_lessons')
          .select('user_id, lesson_id')
          .in('user_id', learnerIds)
          .in('lesson_id', lessonIds);

        if (visitError) {
          throw visitError;
        }

        for (const row of visitRows ?? []) {
          const current = completedItemsByLearner.get(row.user_id) ?? 0;
          completedItemsByLearner.set(row.user_id, current + 1);
        }
      }
    }

    const learners = requests.map((item) => {
      const learnerProfile = learnerById.get(item.learner_id) ?? null;
      const completedItems = completedItemsByLearner.get(item.learner_id) ?? 0;
      const progressPct = totalItems > 0 ? Math.round((completedItems / totalItems) * 100) : 0;

      return {
        learner_id: item.learner_id,
        learner: learnerProfile,
        status: item.status,
        approved_at: item.status === 'approved' ? item.reviewed_at : null,
        progress: {
          completed_items: completedItems,
          total_items: totalItems,
          progress_pct: progressPct,
        },
      };
    });

    return res.status(200).json({
      course: {
        id: course.id,
        title: course.title,
      },
      totals,
      learners,
    });
  } catch (err) {
    console.error('Failed to fetch partner learners progress', err.message || err);
    return res.status(500).json({ error: 'Failed to fetch partner learners progress' });
  }
});

async function getPartnerRequestRow(requestId) {
  const { data: requestRow, error } = await supabase
    .from('course_access_requests')
    .select('id, course_id, learner_id, partner_id, status, requested_at, reviewed_at, reviewed_by, decision_note, created_at, updated_at')
    .eq('id', requestId)
    .maybeSingle();

  if (error) {
    throw error;
  }

  return requestRow;
}

async function handlePartnerDecision(req, res, nextStatus, allowedCurrentStatuses) {
  const requestId = parsePositiveInt(req.params.requestId);
  const partnerUserId = req.user?.id;

  if (!partnerUserId) {
    return res.status(401).json({ error: 'Unauthorized' });
  }

  if (!requestId) {
    return res.status(400).json({ error: 'Invalid requestId' });
  }

  try {
    const isPartner = await ensurePartnerUser(req.user);
    if (!isPartner) {
      return res.status(403).json({ error: 'Partner account required' });
    }

    const requestRow = await getPartnerRequestRow(requestId);
    if (!requestRow) {
      return res.status(404).json({ error: 'Access request not found' });
    }

    if (requestRow.partner_id !== partnerUserId) {
      return res.status(403).json({ error: 'You can only update requests for your own courses' });
    }

    if (!allowedCurrentStatuses.includes(requestRow.status)) {
      return res.status(409).json({
        error: `Cannot transition request from ${requestRow.status} to ${nextStatus}`,
      });
    }

    const decisionNote = typeof req.body?.note === 'string' && req.body.note.trim()
      ? req.body.note.trim().slice(0, 1000)
      : null;

    const { data: updatedRequest, error: updateError } = await supabase
      .from('course_access_requests')
      .update({
        status: nextStatus,
        reviewed_at: new Date().toISOString(),
        reviewed_by: partnerUserId,
        decision_note: decisionNote,
      })
      .eq('id', requestRow.id)
      .select('id, course_id, learner_id, partner_id, status, requested_at, reviewed_at, reviewed_by, decision_note, created_at, updated_at')
      .single();

    if (updateError) {
      throw updateError;
    }

    if (nextStatus === 'approved') {
      const { error: enrollmentError } = await supabase
        .from('users_courses')
        .upsert(
          {
            user_id: requestRow.learner_id,
            course_id: requestRow.course_id,
          },
          { onConflict: 'user_id,course_id' }
        );

      if (enrollmentError) {
        throw enrollmentError;
      }
    }

    return res.status(200).json({ request: updatedRequest });
  } catch (err) {
    console.error('Failed to update course access request', err.message || err);
    return res.status(500).json({ error: 'Failed to update course access request' });
  }
}

router.post('/:requestId/approve', async (req, res) => {
  return handlePartnerDecision(req, res, 'approved', ['requested']);
});

router.post('/:requestId/deny', async (req, res) => {
  return handlePartnerDecision(req, res, 'denied', ['requested']);
});

router.post('/:requestId/revoke', async (req, res) => {
  return handlePartnerDecision(req, res, 'revoked', ['approved']);
});

export default router;