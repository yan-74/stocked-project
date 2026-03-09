import supabase from '../config/supabase.mjs';

export const STREAK_ACTIVITY_TYPES = ['login', 'lesson', 'trade'];

function normalizeDateInput(value) {
  const date = value instanceof Date ? value : new Date(value);

  if (Number.isNaN(date.getTime())) {
    throw new Error('Invalid date value');
  }

  return date;
}

export function getUtcDateString(value = new Date()) {
  return normalizeDateInput(value).toISOString().slice(0, 10);
}

export function getPreviousUtcDateString(value = new Date()) {
  const date = normalizeDateInput(value);
  const utcDate = new Date(Date.UTC(
    date.getUTCFullYear(),
    date.getUTCMonth(),
    date.getUTCDate()
  ));

  utcDate.setUTCDate(utcDate.getUTCDate() - 1);
  return utcDate.toISOString().slice(0, 10);
}

export function calculateNextStreak(currentStreak, lastActiveDate, now = new Date()) {
  const normalizedCurrentStreak = Math.max(0, Number(currentStreak) || 0);
  const todayDate = getUtcDateString(now);
  const yesterdayDate = getPreviousUtcDateString(now);

  if (lastActiveDate === todayDate) {
    return {
      nextStreak: normalizedCurrentStreak,
      nextActiveDate: lastActiveDate,
      shouldUpdateProfile: false,
      reason: 'already-active-today'
    };
  }

  if (lastActiveDate === yesterdayDate) {
    return {
      nextStreak: normalizedCurrentStreak + 1,
      nextActiveDate: todayDate,
      shouldUpdateProfile: true,
      reason: 'consecutive-day'
    };
  }

  return {
    nextStreak: 1,
    nextActiveDate: todayDate,
    shouldUpdateProfile: true,
    reason: lastActiveDate ? 'streak-reset' : 'first-activity'
  };
}

export async function recordUserActivity(userId, activityType, options = {}) {
  const supabaseClient = options.supabaseClient || supabase;
  const now = options.now || new Date();

  if (!userId) {
    throw new Error('userId is required');
  }

  if (!STREAK_ACTIVITY_TYPES.includes(activityType)) {
    throw new Error(`Unsupported activity type: ${activityType}`);
  }

  const todayDate = getUtcDateString(now);

  const { data: profile, error: profileError } = await supabaseClient
    .from('profiles')
    .select('current_streak, last_active_date')
    .eq('id', userId)
    .maybeSingle();

  if (profileError) {
    throw profileError;
  }

  if (!profile) {
    throw new Error(`Profile not found for user ${userId}`);
  }

  const streakDecision = calculateNextStreak(
    profile.current_streak,
    profile.last_active_date,
    now
  );

  const { error: activityError } = await supabaseClient
    .from('user_activity')
    .upsert(
      {
        user_id: userId,
        activity_date: todayDate,
        activity_type: activityType
      },
      {
        onConflict: 'user_id,activity_date,activity_type',
        ignoreDuplicates: true
      }
    );

  if (activityError) {
    throw activityError;
  }

  if (streakDecision.shouldUpdateProfile) {
    const { error: updateError } = await supabaseClient
      .from('profiles')
      .update({
        current_streak: streakDecision.nextStreak,
        last_active_date: streakDecision.nextActiveDate
      })
      .eq('id', userId);

    if (updateError) {
      throw updateError;
    }
  }

  return {
    current_streak: streakDecision.shouldUpdateProfile
      ? streakDecision.nextStreak
      : Math.max(0, Number(profile.current_streak) || 0),
    last_active_date: streakDecision.shouldUpdateProfile
      ? streakDecision.nextActiveDate
      : profile.last_active_date,
    activity_date: todayDate,
    activity_type: activityType,
    did_update_profile: streakDecision.shouldUpdateProfile,
    reason: streakDecision.reason
  };
}

export const streakService = {
  recordUserActivity
};
