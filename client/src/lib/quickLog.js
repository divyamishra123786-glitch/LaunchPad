const PLATFORM_MAP = {
  lc: 'leetcode',
  leetcode: 'leetcode',
  gfg: 'gfg',
  cf: 'codeforces',
  codeforces: 'codeforces',
  hr: 'hackerrank',
  hackerrank: 'hackerrank',
  other: 'other',
};

const DIFFICULTY_MAP = {
  e: 'easy',
  easy: 'easy',
  m: 'medium',
  medium: 'medium',
  h: 'hard',
  hard: 'hard',
};

function titleFromSlug(slug) {
  return slug
    .replace(/[-_]+/g, ' ')
    .trim()
    .replace(/\b\w/g, (c) => c.toUpperCase());
}

function parseProblemUrl(rawUrl) {
  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      return null;
    }
    const host = parsed.hostname.toLowerCase();
    let platform = 'other';
    if (host.includes('leetcode')) platform = 'leetcode';
    else if (host.includes('geeksforgeeks')) platform = 'gfg';
    else if (host.includes('codeforces')) platform = 'codeforces';
    else if (host.includes('hackerrank')) platform = 'hackerrank';

    const segments = parsed.pathname.split('/').filter(Boolean);
    let slug = '';
    const problemsIdx = segments.indexOf('problems');
    if (problemsIdx !== -1 && segments[problemsIdx + 1]) {
      slug = segments[problemsIdx + 1];
    } else if (segments.length > 0) {
      slug = segments[segments.length - 1];
    }

    const derivedTitle = slug && !/^\d+$/.test(slug) ? titleFromSlug(slug) : '';
    return { url: parsed.toString(), platform, derivedTitle };
  } catch {
    return null;
  }
}

/**
 * Pure parser for the DSA quick-log bar.
 * Example: "two sum lc easy #array #hashmap 20m 2x help"
 */
export function parseQuickLog(rawInput) {
  const input = typeof rawInput === 'string' ? rawInput.trim() : '';
  if (!input) {
    return { ok: false, empty: true, error: '' };
  }

  const words = input.split(/\s+/);
  const titleWords = [];
  const topics = [];
  const seenTopics = new Set();

  let platform = 'leetcode';
  let platformExplicit = false;
  let difficulty = 'medium';
  let timeSpentMin = 0;
  let attempts = 1;
  let outcome = 'solved';
  let url = '';
  let urlDerivedTitle = '';
  let parseError = '';

  for (const word of words) {
    const lower = word.toLowerCase();

    // URL token
    if (/^https?:\/\//i.test(word)) {
      const parsedUrl = parseProblemUrl(word);
      if (!parsedUrl) {
        parseError = 'Invalid problem URL.';
        break;
      }
      url = parsedUrl.url;
      if (!platformExplicit) {
        platform = parsedUrl.platform;
      }
      if (parsedUrl.derivedTitle) {
        urlDerivedTitle = parsedUrl.derivedTitle;
      }
      continue;
    }

    // Topic token #array
    if (word.startsWith('#') && word.length > 1) {
      const topic = lower.slice(1);
      if (topic.length <= 24 && !seenTopics.has(topic) && topics.length < 8) {
        seenTopics.add(topic);
        topics.push(topic);
      }
      continue;
    }

    // Platform token
    if (Object.prototype.hasOwnProperty.call(PLATFORM_MAP, lower)) {
      platform = PLATFORM_MAP[lower];
      platformExplicit = true;
      continue;
    }

    // Difficulty token
    if (Object.prototype.hasOwnProperty.call(DIFFICULTY_MAP, lower)) {
      difficulty = DIFFICULTY_MAP[lower];
      continue;
    }

    // Time spent token: 20m, 1h30m, 2h
    const timeMatch = /^(?:(\d+)h)?(?:(\d+)m)?$/.exec(lower);
    if (timeMatch && (timeMatch[1] || timeMatch[2])) {
      const hours = Number(timeMatch[1] || 0);
      const mins = Number(timeMatch[2] || 0);
      const total = hours * 60 + mins;
      if (total < 0 || total > 600) {
        parseError = 'Time spent must be between 0 and 600 minutes.';
        break;
      }
      timeSpentMin = total;
      continue;
    }

    // Attempts token: 2x
    const attemptsMatch = /^(\d+)x$/.exec(lower);
    if (attemptsMatch) {
      const count = Number(attemptsMatch[1]);
      if (count < 1 || count > 50) {
        parseError = 'Attempts must be between 1x and 50x.';
        break;
      }
      attempts = count;
      continue;
    }

    // Outcome tokens
    if (lower === 'help') {
      outcome = 'solved-with-help';
      continue;
    }
    if (lower === 'tried') {
      outcome = 'attempted';
      continue;
    }

    titleWords.push(word);
  }

  if (parseError) {
    return { ok: false, empty: false, error: parseError };
  }

  const rawTitle = titleWords.join(' ').trim() || urlDerivedTitle;
  if (!rawTitle) {
    return {
      ok: false,
      empty: false,
      error: 'Include a problem title or paste a problem URL.',
    };
  }

  if (rawTitle.length > 140) {
    return {
      ok: false,
      empty: false,
      error: 'Title must be at most 140 characters.',
    };
  }

  const title = rawTitle.replace(/\b[a-z]/g, (c) => c.toUpperCase());

  const payload = {
    title,
    platform,
    difficulty,
    timeSpentMin,
    attempts,
    outcome,
    ...(topics.length > 0 ? { topics } : {}),
    ...(url ? { url } : {}),
  };

  return {
    ok: true,
    empty: false,
    error: '',
    payload,
    preview: payload,
  };
}
