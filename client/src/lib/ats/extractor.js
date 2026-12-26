import { ALIAS_TO_SKILL } from './skillsDictionary';
import { STOPWORDS, splitSections, tokenize } from './tokenizer';

function countPhraseMatches(tokens, phraseTokens) {
  const n = phraseTokens.length;
  if (n === 0 || tokens.length < n) return 0;
  let count = 0;
  for (let i = 0; i <= tokens.length - n; i += 1) {
    let match = true;
    for (let j = 0; j < n; j += 1) {
      if (tokens[i + j] !== phraseTokens[j]) {
        match = false;
        break;
      }
    }
    if (match) {
      count += 1;
    }
  }
  return count;
}

function addOccurrence(map, key, meta, section) {
  if (!map.has(key)) {
    map.set(key, {
      ...meta,
      count: 0,
      sections: new Set(),
    });
  }
  const entry = map.get(key);
  entry.count += 1;
  entry.sections.add(section);
}

/**
 * Extract dictionary skills (1-3 word aliases) and frequent 1-3 word phrases
 * from a job description, preserving section importance ('required' | 'preferred' | 'general').
 */
export function extractJobKeywords(jobDescription) {
  const sections = splitSections(jobDescription);
  const allTokens = [];
  const keywordMap = new Map();
  const phraseMap = new Map();

  for (const sec of sections) {
    const tokens = sec.tokens;
    for (const t of tokens) allTokens.push(t);

    let i = 0;
    while (i < tokens.length) {
      let matched = false;
      // Try 3-gram, 2-gram, 1-gram against the skills dictionary
      for (const n of [3, 2, 1]) {
        if (i + n <= tokens.length) {
          const phrase = tokens.slice(i, i + n).join(' ');
          const skill = ALIAS_TO_SKILL.get(phrase);
          if (skill) {
            addOccurrence(
              keywordMap,
              skill.canonical,
              {
                canonical: skill.canonical,
                category: skill.category,
                aliases: skill.aliases,
                source: 'dictionary',
              },
              sec.section
            );
            i += n;
            matched = true;
            break;
          }
        }
      }
      if (!matched) {
        i += 1;
      }
    }

    // Collect candidate 1-3 word phrases after stopword removal
    for (let idx = 0; idx < tokens.length; idx += 1) {
      for (const n of [1, 2, 3]) {
        if (idx + n > tokens.length) continue;
        const slice = tokens.slice(idx, idx + n);
        if (slice.some((t) => STOPWORDS.has(t) || t.length < 2 || /^\d+$/.test(t))) {
          continue;
        }
        const phrase = slice.join(' ');
        if (ALIAS_TO_SKILL.has(phrase)) continue;
        addOccurrence(
          phraseMap,
          phrase,
          {
            canonical: phrase,
            category: 'concepts',
            aliases: [],
            source: 'phrase',
          },
          sec.section
        );
      }
    }
  }

  // Keep phrases that appear at least twice or inside a required section
  const extracted = [...keywordMap.values()];
  for (const p of phraseMap.values()) {
    if (p.count >= 2 || p.sections.has('required')) {
      extracted.push(p);
    }
  }

  return {
    totalTokens: allTokens.length,
    keywords: extracted.slice(0, 80),
  };
}

/**
 * Check whether a keyword (canonical or any alias) appears in the resume tokens
 * and return its match count.
 */
export function countKeywordInResume(resumeTokens, keyword) {
  const candidates = [keyword.canonical, ...(keyword.aliases || [])];
  let total = 0;
  const seenVariants = new Set();

  for (const variant of candidates) {
    const phraseTokens = tokenize(variant);
    const key = phraseTokens.join(' ');
    if (!key || seenVariants.has(key)) continue;
    seenVariants.add(key);
    total += countPhraseMatches(resumeTokens, phraseTokens);
  }

  return total;
}
