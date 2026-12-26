import { apiRequest } from './client';

export function signup({ name, email, password }) {
  return apiRequest('/api/auth/signup', {
    method: 'POST',
    body: { name, email, password },
    skipUnauthorizedHandler: true,
  });
}

export function login({ email, password }) {
  return apiRequest('/api/auth/login', {
    method: 'POST',
    body: { email, password },
    skipUnauthorizedHandler: true,
  });
}

export function logout() {
  return apiRequest('/api/auth/logout', {
    method: 'POST',
    skipUnauthorizedHandler: true,
  });
}

export function getMe() {
  return apiRequest('/api/auth/me', {
    skipUnauthorizedHandler: true,
  });
}

export function exportUserData() {
  return apiRequest('/api/export');
}

export function deleteAccount({ password }) {
  return apiRequest('/api/me', {
    method: 'DELETE',
    body: { password },
  });
}

export function updateGoals({ weeklyApplications, weeklyProblems }) {
  return apiRequest('/api/me/goals', {
    method: 'PATCH',
    body: { weeklyApplications, weeklyProblems },
  });
}

export function importUserData({ mode, data }) {
  return apiRequest('/api/import', {
    method: 'POST',
    body: { mode, data },
  });
}

export function changePassword({ currentPassword, newPassword }) {
  return apiRequest('/api/auth/change-password', {
    method: 'POST',
    body: { currentPassword, newPassword },
  });
}

export function logoutAll() {
  return apiRequest('/api/auth/logout-all', {
    method: 'POST',
  });
}
