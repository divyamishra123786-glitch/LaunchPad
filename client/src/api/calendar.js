import { apiRequest } from './client';

export function getCalendarRange(from, to) {
  return apiRequest(
    `/api/calendar?from=${encodeURIComponent(from)}&to=${encodeURIComponent(to)}`
  );
}
