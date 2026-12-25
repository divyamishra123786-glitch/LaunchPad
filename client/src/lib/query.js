/**
 * Build URLSearchParams string for GET /api/applications.
 */
export function buildApplicationsQuery(filters = {}) {
  const params = new URLSearchParams();

  if (filters.q && filters.q.trim()) {
    params.set('q', filters.q.trim().slice(0, 100));
  }
  if (Array.isArray(filters.statuses) && filters.statuses.length > 0) {
    params.set('status', filters.statuses.join(','));
  }
  if (filters.priority) {
    params.set('priority', filters.priority);
  }
  if (filters.tag && filters.tag.trim()) {
    params.set('tag', filters.tag.trim().toLowerCase());
  }
  if (filters.jobType) {
    params.set('jobType', filters.jobType);
  }
  if (filters.deadlineAfter) {
    params.set('deadlineAfter', new Date(`${filters.deadlineAfter}T00:00:00Z`).toISOString());
  }
  if (filters.deadlineBefore) {
    params.set('deadlineBefore', new Date(`${filters.deadlineBefore}T23:59:59Z`).toISOString());
  }
  if (filters.sort) {
    params.set('sort', filters.sort);
  }
  if (filters.order) {
    params.set('order', filters.order);
  }
  if (filters.page) {
    params.set('page', String(filters.page));
  }
  if (filters.limit) {
    params.set('limit', String(filters.limit));
  }

  return params.toString();
}
