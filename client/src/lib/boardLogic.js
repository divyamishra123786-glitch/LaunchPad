export const BOARD_STATUSES = [
  'wishlist',
  'applied',
  'oa',
  'interview',
  'offer',
  'rejected',
  'withdrawn',
];

export const STATUS_LABELS = {
  wishlist: 'Wishlist',
  applied: 'Applied',
  oa: 'OA',
  interview: 'Interview',
  offer: 'Offer',
  rejected: 'Rejected',
  withdrawn: 'Withdrawn',
};

export const PRIORITY_META = {
  high: { symbol: '▲', label: 'High' },
  medium: { symbol: '■', label: 'Medium' },
  low: { symbol: '●', label: 'Low' },
};

export const JOB_TYPES = ['internship', 'full-time', 'part-time', 'contract'];
export const WORK_MODES = ['onsite', 'remote', 'hybrid'];

/**
 * Group applications by status into an ordered dictionary.
 */
export function groupByStatus(applications) {
  const grouped = {};
  for (const status of BOARD_STATUSES) {
    grouped[status] = [];
  }
  for (const app of applications) {
    if (grouped[app.status]) {
      grouped[app.status].push(app);
    } else {
      grouped.wishlist.push(app);
    }
  }
  return grouped;
}

/**
 * Apply an optimistic status move in memory.
 * Returns { next, previousStatus, changed }.
 */
export function applyOptimisticMove(applications, id, targetStatus) {
  const existing = applications.find((a) => a._id === id);
  if (!existing || existing.status === targetStatus) {
    return { next: applications, previousStatus: existing?.status || null, changed: false };
  }

  const nowIso = new Date().toISOString();
  const next = applications.map((a) => {
    if (a._id !== id) return a;
    return {
      ...a,
      status: targetStatus,
      updatedAt: nowIso,
      stageHistory: [...(a.stageHistory || []), { status: targetStatus, at: nowIso }],
    };
  });

  return { next, previousStatus: existing.status, changed: true };
}

/**
 * Revert an optimistic status move if the API request fails.
 */
export function rollbackMove(applications, previousSnapshot) {
  return applications.map((a) => (a._id === previousSnapshot._id ? previousSnapshot : a));
}

/**
 * Get the adjacent status in the board order for Alt+Left / Alt+Right keyboard moves.
 */
export function getAdjacentStatus(currentStatus, direction) {
  const idx = BOARD_STATUSES.indexOf(currentStatus);
  if (idx === -1) return null;
  const nextIdx = direction === 'left' ? idx - 1 : idx + 1;
  if (nextIdx < 0 || nextIdx >= BOARD_STATUSES.length) return null;
  return BOARD_STATUSES[nextIdx];
}
