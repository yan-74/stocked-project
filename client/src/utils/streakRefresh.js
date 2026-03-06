export const STREAK_REFRESH_EVENT = 'stocked:streak-refresh';

function dispatchStreakRefresh() {
  window.dispatchEvent(new CustomEvent(STREAK_REFRESH_EVENT));
}

export function requestStreakRefresh({ includeDelayed = false, delayMs = 650 } = {}) {
  dispatchStreakRefresh();

  if (includeDelayed) {
    window.setTimeout(() => {
      dispatchStreakRefresh();
    }, delayMs);
  }
}
