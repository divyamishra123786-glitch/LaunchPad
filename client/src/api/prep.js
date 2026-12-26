import { apiRequest } from './client';
import { localTodayDateString } from '../lib/dateStrings';

// Questions
export function listQuestions(queryString = '') {
  const suffix = queryString ? `?${queryString}` : '';
  return apiRequest(`/api/questions${suffix}`);
}

export function createQuestion(payload) {
  return apiRequest('/api/questions', { method: 'POST', body: payload });
}

export function updateQuestion(id, payload) {
  return apiRequest(`/api/questions/${id}`, { method: 'PATCH', body: payload });
}

export function deleteQuestion(id) {
  return apiRequest(`/api/questions/${id}`, { method: 'DELETE' });
}

export function getDueQuestions(onDate = localTodayDateString()) {
  return apiRequest(`/api/questions/due?on=${encodeURIComponent(onDate)}`);
}

export function reviewQuestion(id, grade, onDate = localTodayDateString()) {
  return apiRequest(`/api/questions/${id}/review`, {
    method: 'POST',
    body: { grade, on: onDate },
  });
}

export function importStarterQuestions() {
  return apiRequest('/api/questions/starter/import', { method: 'POST' });
}

// Stories (STAR)
export function listStories() {
  return apiRequest('/api/stories');
}

export function createStory(payload) {
  return apiRequest('/api/stories', { method: 'POST', body: payload });
}

export function updateStory(id, payload) {
  return apiRequest(`/api/stories/${id}`, { method: 'PATCH', body: payload });
}

export function deleteStory(id) {
  return apiRequest(`/api/stories/${id}`, { method: 'DELETE' });
}

// Mock Rounds
export function listMockRounds() {
  return apiRequest('/api/mock-rounds');
}

export function createMockRound(payload) {
  return apiRequest('/api/mock-rounds', { method: 'POST', body: payload });
}

export function deleteMockRound(id) {
  return apiRequest(`/api/mock-rounds/${id}`, { method: 'DELETE' });
}
