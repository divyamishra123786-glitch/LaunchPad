import { apiRequest } from './client';

export function listApplications(queryString = '') {
  const suffix = queryString ? `?${queryString}` : '';
  return apiRequest(`/api/applications${suffix}`);
}

export function getApplication(id) {
  return apiRequest(`/api/applications/${id}`);
}

export function createApplication(payload) {
  return apiRequest('/api/applications', {
    method: 'POST',
    body: payload,
  });
}

export function updateApplication(id, payload) {
  return apiRequest(`/api/applications/${id}`, {
    method: 'PATCH',
    body: payload,
  });
}

export function deleteApplication(id) {
  return apiRequest(`/api/applications/${id}`, {
    method: 'DELETE',
  });
}

export function changeApplicationStatus(id, { status, note }) {
  const body = note ? { status, note } : { status };
  return apiRequest(`/api/applications/${id}/status`, {
    method: 'POST',
    body,
  });
}

export function addApplicationContact(id, contact) {
  return apiRequest(`/api/applications/${id}/contacts`, {
    method: 'POST',
    body: contact,
  });
}

export function deleteApplicationContact(id, contactId) {
  return apiRequest(`/api/applications/${id}/contacts/${contactId}`, {
    method: 'DELETE',
  });
}

export function getUpcoming(days = 14) {
  return apiRequest(`/api/applications/upcoming?days=${encodeURIComponent(days)}`);
}

export function getStats() {
  return apiRequest('/api/applications/stats');
}

export function saveMatchReport(id, report) {
  return apiRequest(`/api/applications/${id}/match-reports`, {
    method: 'POST',
    body: report,
  });
}

export function addRound(id, round) {
  return apiRequest(`/api/applications/${id}/rounds`, {
    method: 'POST',
    body: round,
  });
}

export function updateRound(id, roundId, round) {
  return apiRequest(`/api/applications/${id}/rounds/${roundId}`, {
    method: 'PATCH',
    body: round,
  });
}

export function deleteRound(id, roundId) {
  return apiRequest(`/api/applications/${id}/rounds/${roundId}`, {
    method: 'DELETE',
  });
}

export function bulkCreateApplications(rows) {
  return apiRequest('/api/applications/bulk', {
    method: 'POST',
    body: { rows },
  });
}
