import supabase from '../config/supabase.mjs';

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

async function isPartnerUserId(userId) {
  if (!userId) return false;

  const { data: profile, error } = await supabase
    .from('profiles')
    .select('id, account_type, is_partner')
    .eq('id', userId)
    .maybeSingle();

  if (error) {
    throw error;
  }

  return isPartnerProfile(profile);
}

export async function getCourseAccessRequirements(courseId) {
  const { data: course, error: courseError } = await supabase
    .from('courses')
    .select('id, source, created_by')
    .eq('id', courseId)
    .maybeSingle();

  if (courseError) {
    throw courseError;
  }

  if (!course) {
    return {
      exists: false,
      requiresApproval: false,
      course: null,
      partnerId: null,
    };
  }

  if (course.source !== 'community' || !course.created_by) {
    return {
      exists: true,
      requiresApproval: false,
      course,
      partnerId: null,
    };
  }

  const ownerIsPartner = await isPartnerUserId(course.created_by);
  if (!ownerIsPartner) {
    return {
      exists: true,
      requiresApproval: false,
      course,
      partnerId: null,
    };
  }

  return {
    exists: true,
    requiresApproval: true,
    course,
    partnerId: course.created_by,
  };
}

export async function hasApprovedCourseAccess(userId, courseId) {
  const requirements = await getCourseAccessRequirements(courseId);

  if (!requirements.exists) {
    return {
      allowed: false,
      reason: 'course_not_found',
      requirements,
    };
  }

  if (!requirements.requiresApproval) {
    return {
      allowed: true,
      reason: 'not_required',
      requirements,
    };
  }

  if (!userId) {
    return {
      allowed: false,
      reason: 'auth_required',
      requirements,
    };
  }

  if (userId === requirements.partnerId) {
    return {
      allowed: true,
      reason: 'owner',
      requirements,
    };
  }

  const { data: requestRow, error: requestError } = await supabase
    .from('course_access_requests')
    .select('status')
    .eq('course_id', courseId)
    .eq('learner_id', userId)
    .maybeSingle();

  if (requestError) {
    throw requestError;
  }

  return {
    allowed: requestRow?.status === 'approved',
    reason: requestRow?.status === 'approved' ? 'approved' : 'approval_required',
    requirements,
  };
}

export async function resolveCourseIdFromLessonId(lessonId) {
  const { data: lesson, error } = await supabase
    .from('lessons')
    .select('id, course_id')
    .eq('id', lessonId)
    .maybeSingle();

  if (error) {
    throw error;
  }

  if (!lesson) {
    return null;
  }

  return lesson.course_id;
}

export async function resolveCourseIdFromExerciseId(exerciseId) {
  const { data: exercise, error: exerciseError } = await supabase
    .from('exercises')
    .select('id, lesson_id')
    .eq('id', exerciseId)
    .maybeSingle();

  if (exerciseError) {
    throw exerciseError;
  }

  if (!exercise) {
    return null;
  }

  return resolveCourseIdFromLessonId(exercise.lesson_id);
}