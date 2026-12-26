/**
 * Pure service worker cache decision helpers.
 * Mirrors the rules enforced in client/public/sw.js so they can be unit tested.
 */

export const SHELL_CACHE_NAME = 'launchpad-shell-v1';

export function isApiPath(pathname) {
  return pathname === '/api' || pathname.startsWith('/api/') || pathname === '/health';
}

export function shouldCacheRequest(urlString, method = 'GET', appOrigin = '') {
  if (String(method).toUpperCase() !== 'GET') return false;

  let url;
  try {
    url = new URL(urlString, appOrigin || 'http://localhost');
  } catch {
    return false;
  }

  if (appOrigin && url.origin !== appOrigin) return false;
  if (url.protocol !== 'http:' && url.protocol !== 'https:') return false;

  // NEVER cache API responses or health checks (authenticated/private data)
  if (isApiPath(url.pathname)) return false;

  // Cache static shell assets and public manifest/icon/offline page
  return (
    url.pathname.startsWith('/assets/') ||
    url.pathname === '/manifest.webmanifest' ||
    url.pathname === '/icon.svg' ||
    url.pathname === '/offline.html'
  );
}
