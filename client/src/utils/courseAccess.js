export async function fetchCourseAccessStatus({ courseId, accessToken }) {
  if (!courseId || !accessToken) {
    return {
      status: 'not_requested',
      request: null,
    };
  }

  const response = await fetch(`/api/course-access/${courseId}/status`, {
    headers: {
      Authorization: `Bearer ${accessToken}`,
    },
  });

  if (!response.ok) {
    if (response.status === 404) {
      return {
        status: 'not_requested',
        request: null,
      };
    }

    throw new Error(`Failed to fetch course access status (${response.status})`);
  }

  const payload = await response.json();
  return {
    status: payload?.status ?? 'not_requested',
    request: payload?.request ?? null,
  };
}

export async function requestCourseAccess({ courseId, accessToken }) {
  if (!courseId || !accessToken) {
    throw new Error('Missing courseId or access token');
  }

  const response = await fetch(`/api/course-access/${courseId}/request`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
    },
  });

  if (!response.ok) {
    let message = `Failed to request access (${response.status})`;
    try {
      const payload = await response.json();
      if (payload?.error) {
        message = payload.error;
      }
    } catch {
      // no-op: fallback message above is enough
    }

    throw new Error(message);
  }

  const payload = await response.json();
  return payload?.request ?? null;
}

export async function fetchPartnerCourseRequests({ courseId, accessToken }) {
  if (!courseId || !accessToken) {
    throw new Error('Missing courseId or access token');
  }

  const response = await fetch(`/api/course-access/partner/courses/${courseId}/requests`, {
    headers: {
      Authorization: `Bearer ${accessToken}`,
    },
  });

  if (!response.ok) {
    let message = `Failed to fetch requests (${response.status})`;
    try {
      const payload = await response.json();
      if (payload?.error) {
        message = payload.error;
      }
    } catch {
      // no-op
    }
    throw new Error(message);
  }

  const payload = await response.json();
  return payload?.requests ?? [];
}

export async function fetchPartnerCourseLearnerProgress({ courseId, accessToken }) {
  if (!courseId || !accessToken) {
    throw new Error('Missing courseId or access token');
  }

  const response = await fetch(`/api/course-access/partner/courses/${courseId}/learners-progress`, {
    headers: {
      Authorization: `Bearer ${accessToken}`,
    },
  });

  if (!response.ok) {
    let message = `Failed to fetch learner progress (${response.status})`;
    try {
      const payload = await response.json();
      if (payload?.error) {
        message = payload.error;
      }
    } catch {
      // no-op
    }
    throw new Error(message);
  }

  return response.json();
}

export async function decideCourseAccessRequest({ requestId, decision, note, accessToken }) {
  if (!requestId || !decision || !accessToken) {
    throw new Error('Missing requestId, decision, or access token');
  }

  const normalizedDecision = String(decision).trim().toLowerCase();
  if (!['approve', 'deny', 'revoke'].includes(normalizedDecision)) {
    throw new Error('Invalid decision');
  }

  const response = await fetch(`/api/course-access/${requestId}/${normalizedDecision}`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ note: note || '' }),
  });

  if (!response.ok) {
    let message = `Failed to ${normalizedDecision} request (${response.status})`;
    try {
      const payload = await response.json();
      if (payload?.error) {
        message = payload.error;
      }
    } catch {
      // no-op
    }

    throw new Error(message);
  }

  const payload = await response.json();
  return payload?.request ?? null;
}

export function getAccessStatusLabel(status) {
  switch (status) {
    case 'approved':
      return 'Approved';
    case 'requested':
      return 'Pending Approval';
    case 'denied':
      return 'Denied';
    case 'revoked':
      return 'Revoked';
    default:
      return 'Not Requested';
  }
}

export function hasApprovedAccess(status) {
  return status === 'approved';
}

export function isPartnerCourseAccessEnabled() {
  const raw = import.meta.env.VITE_ENABLE_PARTNER_COURSE_ACCESS;
  if (typeof raw !== 'string') {
    return true;
  }

  const normalized = raw.trim().toLowerCase();
  if (['1', 'true', 'yes', 'on'].includes(normalized)) {
    return true;
  }

  if (['0', 'false', 'no', 'off'].includes(normalized)) {
    return false;
  }

  return true;
}