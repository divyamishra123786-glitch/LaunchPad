import { countKeywordInResume, extractJobKeywords } from './extractor';
import { runFormatChecks } from './formatChecks';
import { CATEGORY_LABELS } from './skillsDictionary';
import { normalizeText, tokenize } from './tokenizer';

export const MIN_JD_TOKENS = 30;
export const MIN_RESUME_CHARS = 100;

export function computeKeywordWeight(keyword) {
  let sectionMultiplier = 1;
  if (keyword.sections.has('required')) {
    sectionMultiplier = 3;
  } else if (keyword.sections.has('preferred')) {
    sectionMultiplier = 1.5;
  }
  const freqBonus = Math.min(2, 1 + Math.log2(Math.max(1, keyword.count)));
  return Number((sectionMultiplier * freqBonus).toFixed(4));
}

/**
 * Pure, browser-only ATS keyword matcher.
 * Nothing is sent to the server unless the user explicitly saves a report.
 */
export function matchResumeToJob(rawResume, rawJobDescription) {
  const resumeText = normalizeText(rawResume);
  const jdText = normalizeText(rawJobDescription);

  const resumeWarning =
    resumeText.trim().length < MIN_RESUME_CHARS
      ? 'Your resume is under 100 characters. Paste your full plain-text resume for accurate results.'
      : '';

  const { totalTokens, keywords } = extractJobKeywords(jdText);
  const formatChecks = runFormatChecks(resumeText);

  if (totalTokens < MIN_JD_TOKENS) {
    return {
      insufficientJobDescription: true,
      notice: `Paste more of the job description (found ${totalTokens} tokens; need at least ${MIN_JD_TOKENS}) to compute a match score.`,
      resumeWarning,
      score: null,
      categoryScores: [],
      matched: [],
      missingRequired: [],
      missingPreferred: [],
      formatChecks,
      tailoringIdeas: [],
      disclaimer:
        'This tool estimates keyword coverage in your browser. Real ATS systems and human reviewers evaluate context, projects, and experience differently.',
    };
  }

  const resumeTokens = tokenize(resumeText);
  let totalWeight = 0;
  let matchedWeight = 0;

  const categoryTotals = new Map();
  const matched = [];
  const missingRequired = [];
  const missingPreferred = [];

  for (const kw of keywords) {
    const weight = computeKeywordWeight(kw);
    const resumeCount = countKeywordInResume(resumeTokens, kw);
    const isMatched = resumeCount > 0;

    totalWeight += weight;
    if (isMatched) {
      matchedWeight += weight;
    }

    const cat = kw.category || 'concepts';
    if (!categoryTotals.has(cat)) {
      categoryTotals.set(cat, { category: cat, label: CATEGORY_LABELS[cat] || cat, total: 0, matched: 0 });
    }
    const catBucket = categoryTotals.get(cat);
    catBucket.total += weight;
    if (isMatched) catBucket.matched += weight;

    const item = {
      keyword: kw.canonical,
      category: cat,
      weight,
      jdCount: kw.count,
      resumeCount,
      required: kw.sections.has('required'),
      preferred: kw.sections.has('preferred'),
    };

    if (isMatched) {
      matched.push(item);
    } else if (item.required) {
      missingRequired.push(item);
    } else {
      missingPreferred.push(item);
    }
  }

  matched.sort((a, b) => b.weight - a.weight);
  missingRequired.sort((a, b) => b.weight - a.weight);
  missingPreferred.sort((a, b) => b.weight - a.weight);

  const score = totalWeight > 0 ? Math.round((100 * matchedWeight) / totalWeight) : 0;
  const categoryScores = [...categoryTotals.values()].map((c) => ({
    category: c.category,
    label: c.label,
    score: c.total > 0 ? Math.round((100 * c.matched) / c.total) : 0,
  }));

  const tailoringIdeas = [];
  const topMissingReq = missingRequired.slice(0, 5).map((m) => m.keyword);
  const topMissingPref = missingPreferred.slice(0, 5).map((m) => m.keyword);

  if (topMissingReq.length > 0) {
    tailoringIdeas.push(
      `Required keywords not found (${topMissingReq.join(', ')}): add this ONLY if you really have the skill and can discuss it in an interview.`
    );
  }
  if (topMissingPref.length > 0) {
    tailoringIdeas.push(
      `Preferred/other keywords not found (${topMissingPref.join(', ')}): add this ONLY if you really have the skill—never invent experience.`
    );
  }
  for (const check of formatChecks) {
    if (!check.passed) {
      tailoringIdeas.push(`${check.label}: ${check.advice}`);
    }
  }

  return {
    insufficientJobDescription: false,
    notice: '',
    resumeWarning,
    score,
    categoryScores,
    matched,
    missingRequired,
    missingPreferred,
    formatChecks,
    tailoringIdeas,
    disclaimer:
      'This tool estimates keyword coverage in your browser. Real ATS systems and human reviewers evaluate context, projects, and experience differently.',
  };
}
