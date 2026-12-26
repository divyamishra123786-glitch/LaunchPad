import { apiRequest } from './client';

export function listResumes() {
  return apiRequest('/api/resumes');
}

export function getResume(id) {
  return apiRequest(`/api/resumes/${id}`);
}

export function createResume(payload) {
  return apiRequest('/api/resumes', {
    method: 'POST',
    body: payload,
  });
}

export function updateResume(id, payload) {
  return apiRequest(`/api/resumes/${id}`, {
    method: 'PATCH',
    body: payload,
  });
}

export function duplicateResume(id) {
  return apiRequest(`/api/resumes/${id}/duplicate`, {
    method: 'POST',
  });
}

export function deleteResume(id) {
  return apiRequest(`/api/resumes/${id}`, {
    method: 'DELETE',
  });
}

export function compareResumes(aId, bId) {
  return apiRequest(
    `/api/resumes/compare?a=${encodeURIComponent(aId)}&b=${encodeURIComponent(bId)}`
  );
}

export function getResumePerformance() {
  return apiRequest('/api/resumes/performance');
}
