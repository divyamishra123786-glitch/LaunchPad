export const MAX_ATS_INPUT_CHARS = 50000;

export const STOPWORDS = new Set([
  'a', 'an', 'the', 'and', 'or', 'but', 'if', 'then', 'else', 'when', 'at', 'by', 'for',
  'with', 'about', 'against', 'between', 'into', 'through', 'during', 'before', 'after',
  'above', 'below', 'to', 'from', 'up', 'down', 'in', 'out', 'on', 'off', 'over', 'under',
  'again', 'further', 'once', 'here', 'there', 'all', 'any', 'both', 'each', 'few', 'more',
  'most', 'other', 'some', 'such', 'no', 'nor', 'not', 'only', 'own', 'same', 'so', 'than',
  'too', 'very', 'can', 'will', 'just', 'should', 'now', 'is', 'are', 'was', 'were', 'be',
  'been', 'being', 'have', 'has', 'had', 'having', 'do', 'does', 'did', 'doing', 'would',
  'could', 'might', 'must', 'shall', 'may', 'this', 'that', 'these', 'those', 'i', 'you',
  'he', 'she', 'it', 'we', 'they', 'them', 'their', 'our', 'your', 'his', 'her', 'its',
  'who', 'whom', 'which', 'what', 'whose', 'where', 'why', 'how', 'as', 'of', 'also',
  'well', 'including', 'using', 'used', 'use', 'work', 'working', 'experience', 'years',
  'year', 'team', 'teams', 'role', 'position', 'company', 'ability', 'strong', 'good',
  'great', 'excellent', 'skills', 'skill', 'knowledge', 'understanding', 'familiarity',
  'plus', 'etc', 'eg', 'ie', 'per', 'via', 'within', 'across', 'around', 'new', 'high',
  'requirements', 'required', 'qualifications', 'preferred', 'bonus', 'responsibilities',
]);

const SPECIAL_TECH_TOKENS = new Set([
  'c++',
  'c#',
  'f#',
  '.net',
  'asp.net',
  'node.js',
  'next.js',
  'nuxt.js',
  'react.js',
  'vue.js',
  'express.js',
  'three.js',
  'd3.js',
  'socket.io',
  'ci/cd',
  'tcp/ip',
  'ui/ux',
  'html5',
  'css3',
  'es6',
]);

function isWordChar(ch) {
  const code = ch.charCodeAt(0);
  return (
    (code >= 48 && code <= 57) || // 0-9
    (code >= 65 && code <= 90) || // A-Z
    (code >= 97 && code <= 122) || // a-z
    ch === '_'
  );
}

/**
 * Truncate and normalize line endings without backtracking regexes.
 */
export function normalizeText(rawText, maxChars = MAX_ATS_INPUT_CHARS) {
  if (typeof rawText !== 'string') return '';
  const sliced = rawText.length > maxChars ? rawText.slice(0, maxChars) : rawText;
  return sliced.replace(/\r\n/g, '\n').replace(/\r/g, '\n');
}

/**
 * Linear-time tokenizer that preserves special tech tokens like:
 * c++, c#, f#, .net, asp.net, node.js, next.js, react.js, ci/cd, tcp/ip.
 */
export function tokenize(rawText, maxChars = MAX_ATS_INPUT_CHARS) {
  const text = normalizeText(rawText, maxChars).toLowerCase();
  const tokens = [];
  const len = text.length;
  let i = 0;

  while (i < len) {
    const ch = text[i];

    // Handle leading dot for ".net"
    if (ch === '.' && i + 3 < len && text.slice(i, i + 4) === '.net') {
      const nextCh = i + 4 < len ? text[i + 4] : ' ';
      if (!isWordChar(nextCh)) {
        tokens.push('.net');
        i += 4;
        continue;
      }
    }

    if (!isWordChar(ch)) {
      i += 1;
      continue;
    }

    // Read base word characters
    let end = i + 1;
    while (end < len && isWordChar(text[end])) {
      end += 1;
    }

    // Check for suffixes like ++, #, .js, .io, .net, /cd, /ip, /ux
    if (end + 1 < len && text[end] === '+' && text[end + 1] === '+') {
      end += 2;
    } else if (end < len && text[end] === '#') {
      end += 1;
    } else if (end < len && (text[end] === '.' || text[end] === '/')) {
      const sep = text[end];
      let subEnd = end + 1;
      while (subEnd < len && isWordChar(text[subEnd])) {
        subEnd += 1;
      }
      const candidate = text.slice(i, subEnd);
      if (SPECIAL_TECH_TOKENS.has(candidate)) {
        end = subEnd;
      } else if (sep === '/' && text.slice(i, end) === 'c' && text.slice(end + 1, subEnd) === 'c++') {
        tokens.push('c');
        tokens.push('c++');
        i = subEnd;
        continue;
      }
    }

    // Check for c/c++ where end stopped at /
    const token = text.slice(i, end);
    if (token) {
      tokens.push(token);
    }
    i = end;
  }

  return tokens;
}

/**
 * Split normalized text into sections tagged as 'required' | 'preferred' | 'general'
 * using simple linear line checks (zero catastrophic backtracking).
 */
export function splitSections(rawText, maxChars = MAX_ATS_INPUT_CHARS) {
  const normalized = normalizeText(rawText, maxChars);
  const lines = normalized.split('\n');
  const sections = [];
  let currentType = 'general';

  for (const line of lines) {
    const trimmed = line.trim().toLowerCase();
    if (!trimmed) continue;

    if (trimmed.length <= 80) {
      if (
        trimmed.includes('required') ||
        trimmed.includes('must have') ||
        trimmed.includes('requirements') ||
        trimmed.includes('qualifications') ||
        trimmed.includes('minimum qualifications')
      ) {
        currentType = 'required';
      } else if (
        trimmed.includes('preferred') ||
        trimmed.includes('nice to have') ||
        trimmed.includes('bonus') ||
        trimmed.includes('good to have')
      ) {
        currentType = 'preferred';
      }
    }

    sections.push({
      section: currentType,
      text: line,
      tokens: tokenize(line, maxChars),
    });
  }

  return sections;
}
