import { normalizeText } from './tokenizer';

const ACTION_VERBS = new Set([
  'achieved', 'architected', 'automated', 'built', 'collaborated', 'configured',
  'created', 'decreased', 'delivered', 'deployed', 'designed', 'developed',
  'diagnosed', 'drove', 'eliminated', 'engineered', 'established', 'evaluated',
  'expanded', 'fixed', 'implemented', 'improved', 'increased', 'integrated',
  'launched', 'led', 'maintained', 'managed', 'migrated', 'modeled', 'monitored',
  'optimized', 'orchestrated', 'owned', 'paired', 'planned', 'prevented',
  'profiled', 'prototyped', 'published', 'reduced', 'refactored', 'rebuilt',
  'released', 'researched', 'resolved', 'scaled', 'shipped', 'simplified',
  'solved', 'spearheaded', 'standardized', 'streamlined', 'tested', 'tuned',
  'upgraded', 'validated', 'wrote',
]);

function hasEmailAddress(text) {
  const words = text.split(/\s+/);
  for (const raw of words) {
    const w = raw.replace(/^[,(<"']+|[>,)"'.:;]+$/g, '');
    const at = w.indexOf('@');
    if (at > 0 && at < w.length - 3) {
      const dot = w.indexOf('.', at + 2);
      if (dot > at + 1 && dot < w.length - 1) {
        return true;
      }
    }
  }
  return false;
}

function hasDigit(text) {
  for (let i = 0; i < text.length; i += 1) {
    const code = text.charCodeAt(i);
    if (code >= 48 && code <= 57) return true;
  }
  return false;
}

export function runFormatChecks(rawResume) {
  const text = normalizeText(rawResume);
  const lower = text.toLowerCase();
  const lines = text.split('\n');

  const headingsFound = ['education', 'skills', 'experience', 'projects'].filter((h) =>
    lines.some((line) => {
      const t = line.trim().toLowerCase();
      return t === h || t.startsWith(`${h}:`) || t.startsWith(`${h} `);
    })
  );
  const hasHeadings = headingsFound.length >= 2;

  const hasEmail = hasEmailAddress(text);

  const hasProfileLink =
    lower.includes('github.com') || lower.includes('linkedin.com');

  const bulletLines = lines
    .map((l) => l.trim())
    .filter((l) => l.startsWith('- ') || l.startsWith('* ') || l.startsWith('• '));

  let verbBullets = 0;
  for (const bullet of bulletLines) {
    const afterBullet = bullet.slice(2).trim().toLowerCase();
    const firstWord = afterBullet.split(/\s+/)[0] || '';
    const cleanedWord = firstWord.replace(/[^a-z]/g, '');
    if (ACTION_VERBS.has(cleanedWord)) {
      verbBullets += 1;
    }
  }
  const hasActionVerbs =
    bulletLines.length > 0 && verbBullets >= Math.ceil(bulletLines.length / 2);

  const hasMetrics = hasDigit(text) && (text.includes('%') || /\d/.test(text));
  const charLen = text.trim().length;
  const reasonableLength = charLen >= 400 && charLen <= 12000;

  return [
    {
      id: 'headings',
      label: 'Standard section headings',
      passed: hasHeadings,
      advice: hasHeadings
        ? `Found sections: ${headingsFound.join(', ')}.`
        : 'Include clear headings such as Education, Skills, Experience, and Projects.',
    },
    {
      id: 'email',
      label: 'Contact email present',
      passed: hasEmail,
      advice: hasEmail
        ? 'Email address detected.'
        : 'Add a plain-text contact email near the top of your resume.',
    },
    {
      id: 'links',
      label: 'GitHub or LinkedIn link',
      passed: hasProfileLink,
      advice: hasProfileLink
        ? 'Profile link detected.'
        : 'Include a GitHub or LinkedIn URL so reviewers can verify your work.',
    },
    {
      id: 'verbs',
      label: 'Bullets start with action verbs',
      passed: hasActionVerbs,
      advice:
        bulletLines.length === 0
          ? 'Use "- " bullet lines starting with action verbs (e.g. Built, Reduced, Designed).'
          : hasActionVerbs
            ? `${verbBullets} of ${bulletLines.length} bullets start with a strong action verb.`
            : `Only ${verbBullets} of ${bulletLines.length} bullets start with an action verb.`,
    },
    {
      id: 'metrics',
      label: 'Quantified numbers or metrics',
      passed: hasMetrics,
      advice: hasMetrics
        ? 'Numeric metrics detected.'
        : 'Add measurable outcomes (e.g. latency %, users served, test count) where accurate.',
    },
    {
      id: 'length',
      label: 'Reasonable plain-text length',
      passed: reasonableLength,
      advice: reasonableLength
        ? `${charLen} characters (within typical 1–2 page plain-text range).`
        : charLen < 400
          ? 'Resume text looks short; paste your complete resume.'
          : 'Resume text is quite long; consider trimming older or unrelated details.',
    },
  ];
}
