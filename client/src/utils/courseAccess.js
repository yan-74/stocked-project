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

export function hasApprovedAccess(status) {
  return status === 'approved';
}