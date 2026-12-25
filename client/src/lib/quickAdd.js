import { parseDeadlineToken } from './dates';

const PRIORITY_VALUES = new Set(['low', 'medium', 'high']);

/**
 * Pure parser for the LaunchPad quick-add bar.
 * Examples:
 *   "Acme - SDE Intern #remote #backend !high @2026-01-15"
 *   "Backend Engineer @ Stripe #fintech @+7d"
 *   "Stripe — New Grad SWE !medium @fri"
 */
export function parseQuickAdd(rawInput, now = new Date()) {
  const input = typeof rawInput === 'string' ? rawInput.trim() : '';
  if (!input) {
    return { ok: false, empty: true, error: '' };
  }

  const tags = [];
  const seenTags = new Set();
  let priority = 'medium';
  let deadline = null;
  let dateError = '';

  // Extract inline tokens (#tag, !priority, @deadline) while preserving " @ " separator
  const words = input.split(/\s+/);
  const textWords = [];

  for (let i = 0; i < words.length; i += 1) {
    const word = words[i];

    if (word.startsWith('#') && word.length > 1) {
      const tag = word.slice(1).toLowerCase();
      if (tag.length <= 24 && !seenTags.has(tag) && tags.length < 10) {
        seenTags.add(tag);
        tags.push(tag);
      }
      continue;
    }

    if (word.startsWith('!') && word.length > 1) {
      const cand = word.slice(1).toLowerCase();
      if (PRIORITY_VALUES.has(cand)) {
        priority = cand;
        continue;
      }
    }

    // Standalone "@" is the "Role @ Company" separator
    if (word.startsWith('@') && word.length > 1) {
      const rawDate = word.slice(1);
      const parsedDate = parseDeadlineToken(rawDate, now);
      if (!parsedDate) {
        dateError = `Invalid date "${rawDate}". Use @YYYY-MM-DD, @+7d, or @fri.`;
      } else {
        deadline = parsedDate;
      }
      continue;
    }

    textWords.push(word);
  }

  const cleanText = textWords.join(' ').trim();

  let company = '';
  let role = '';

  if (cleanText.includes(' — ')) {
    const idx = cleanText.indexOf(' — ');
    company = cleanText.slice(0, idx).trim();
    role = cleanText.slice(idx + 3).trim();
  } else if (cleanText.includes(' - ')) {
    const idx = cleanText.indexOf(' - ');
    company = cleanText.slice(0, idx).trim();
    role = cleanText.slice(idx + 3).trim();
  } else if (cleanText.includes(' @ ')) {
    const idx = cleanText.indexOf(' @ ');
    role = cleanText.slice(0, idx).trim();
    company = cleanText.slice(idx + 3).trim();
  } else {
    company = cleanText;
  }

  if (dateError) {
    return {
      ok: false,
      empty: false,
      error: dateError,
      preview: { company, role, tags, priority, deadline: null },
    };
  }

  if (!company || !role) {
    return {
      ok: false,
      empty: false,
      error: 'Include both company and role (e.g. "Acme - SDE Intern" or "SDE Intern @ Acme").',
      preview: { company, role, tags, priority, deadline },
    };
  }

  if (company.length > 100) {
    return {
      ok: false,
      empty: false,
      error: 'Company must be at most 100 characters.',
      preview: { company, role, tags, priority, deadline },
    };
  }

  if (role.length > 120) {
    return {
      ok: false,
      empty: false,
      error: 'Role must be at most 120 characters.',
      preview: { company, role, tags, priority, deadline },
    };
  }

  return {
    ok: true,
    empty: false,
    error: '',
    payload: {
      company,
      role,
      priority,
      status: 'wishlist',
      ...(tags.length > 0 ? { tags } : {}),
      ...(deadline ? { deadline: deadline.toISOString() } : {}),
    },
    preview: {
      company,
      role,
      priority,
      tags,
      deadline,
    },
  };
}
