/**
 * Safe localStorage wrapper for non-sensitive UI preferences (theme, view, filters).
 * Never store auth tokens here.
 */
const PREFIX = 'launchpad:';

export function readPref(key, fallback = null) {
  try {
    const raw = window.localStorage.getItem(PREFIX + key);
    if (raw === null) return fallback;
    return JSON.parse(raw);
  } catch {
    return fallback;
  }
}

export function writePref(key, value) {
  try {
    window.localStorage.setItem(PREFIX + key, JSON.stringify(value));
  } catch {
    // Ignore storage quota or private-mode errors
  }
}

export function removePref(key) {
  try {
    window.localStorage.removeItem(PREFIX + key);
  } catch {
    // Ignore storage errors
  }
}
