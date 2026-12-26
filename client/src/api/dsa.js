import { apiRequest } from './client';
import { localTodayDateString } from '../lib/dateStrings';

export function listProblems(queryString = '') {
  const suffix = queryString ? `?${queryString}` : '';
  return apiRequest(`/api/dsa/problems${suffix}`);
}

export function getProblem(id) {
  return apiRequest(`/api/dsa/problems/${id}`);
}

export function createProblem(payload) {
  return apiRequest('/api/dsa/problems', {
    method: 'POST',
    body: {
      solvedOn: localTodayDateString(),
      ...payload,
    },
  });
}

export function updateProblem(id, payload) {
  return apiRequest(`/api/dsa/problems/${id}`, {
    method: 'PATCH',
    body: payload,
  });
}

export function deleteProblem(id) {
  return apiRequest(`/api/dsa/problems/${id}`, {
    method: 'DELETE',
  });
}

export function reviewProblem(id, grade, onDate = localTodayDateString()) {
  return apiRequest(`/api/dsa/problems/${id}/review`, {
    method: 'POST',
    body: { grade, on: onDate },
  });
}

export function resetProblemReview(id) {
  return apiRequest(`/api/dsa/problems/${id}/reset-review`, {
    method: 'POST',
  });
}

export function getDueReviews(onDate = localTodayDateString()) {
  return apiRequest(`/api/dsa/due?on=${encodeURIComponent(onDate)}`);
}

export function getDsaInsights(onDate = localTodayDateString()) {
  return apiRequest(`/api/dsa/insights?on=${encodeURIComponent(onDate)}`);
}

export function bulkCreateProblems(rows) {
  return apiRequest('/api/dsa/problems/bulk', {
    method: 'POST',
    body: { rows },
  });
}
