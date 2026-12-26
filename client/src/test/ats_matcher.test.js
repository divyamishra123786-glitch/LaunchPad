import { describe, it, expect } from 'vitest';
import { tokenize, MAX_ATS_INPUT_CHARS } from '../lib/ats/tokenizer';
import { SKILLS_DICTIONARY } from '../lib/ats/skillsDictionary';
import { computeKeywordWeight, matchResumeToJob } from '../lib/ats/matcher';
import { runFormatChecks } from '../lib/ats/formatChecks';

describe('ATS Tokenizer & Skills Dictionary', () => {
  it('preserves c++, c#, .net, node.js, ci/cd, and next.js tokens', () => {
    const tokens = tokenize('Built C++, C#, .NET, Node.js, Next.js, and CI/CD pipelines.');
    expect(tokens).toContain('c++');
    expect(tokens).toContain('c#');
    expect(tokens).toContain('.net');
    expect(tokens).toContain('node.js');
    expect(tokens).toContain('next.js');
    expect(tokens).toContain('ci/cd');
  });

  it('contains at least 250 canonical skills in the dictionary', () => {
    expect(SKILLS_DICTIONARY.length).toBeGreaterThanOrEqual(250);
  });

  it('caps input at 50,000 characters and handles malicious repeated/nested input quickly', () => {
    const longInput = `${'('.repeat(25000)}${'a'.repeat(30000)} node.js`;
    const start = performance.now();
    const tokens = tokenize(longInput);
    const elapsed = performance.now() - start;

    expect(elapsed).toBeLessThan(200);
    // 'node.js' is beyond 50,000 chars so it is truncated
    expect(tokens).not.toContain('node.js');
    expect(longInput.length).toBeGreaterThan(MAX_ATS_INPUT_CHARS);
  });
});

describe('ATS Format Checks', () => {
  it('passes all 6 checks on a well-structured resume', () => {
    const goodResume = [
      'Alex Rivera',
      'alex@example.com | https://github.com/alex | https://linkedin.com/in/alex',
      'Education',
      'B.S. Computer Science, 2027',
      'Skills',
      'JavaScript, TypeScript, Node.js, PostgreSQL, Docker',
      'Experience',
      '- Built REST APIs serving 1,200 daily users with 99.9% uptime.',
      '- Reduced query latency by 40% via composite indexes and Redis caching.',
      'Projects',
      '- Designed automated CI pipeline running 80+ tests on every commit.',
      '- Implemented accessible React UI with keyboard navigation and zero external UI kits.',
    ].join('\n');

    const checks = runFormatChecks(goodResume);
    expect(checks).toHaveLength(6);
    expect(checks.every((c) => c.passed)).toBe(true);
  });

  it('flags missing headings, email, links, verbs, metrics, and short length', () => {
    const checks = runFormatChecks('Just a short blurb without structure.');
    expect(checks.every((c) => !c.passed)).toBe(true);
  });
});

describe('ATS Matcher Scoring & Edge Cases', () => {
  it('returns notice when job description has fewer than 30 tokens and warning for short resume', () => {
    const res = matchResumeToJob('short', 'Looking for a React developer.');
    expect(res.insufficientJobDescription).toBe(true);
    expect(res.score).toBeNull();
    expect(res.notice).toMatch(/Paste more of the job description/i);
    expect(res.resumeWarning).toMatch(/under 100 characters/i);
  });

  it('matches aliases (js->javascript, k8s->kubernetes, postgres->postgresql, ml->machine learning)', () => {
    const resume = [
      'Education',
      'B.S. CS | alex@example.com | https://github.com/alex',
      'Skills',
      'Experienced with JS, NodeJS, ReactJS, K8s, Postgres, and ML pipelines in production.',
      'Experience',
      '- Built services with 99% uptime.',
    ].join('\n');

    const jd = [
      'Requirements',
      'We are hiring a software engineer to build scalable backend services and web apps.',
      'You will work closely with product engineers on APIs, data storage, and cloud deployments.',
      'Must have strong skills in JavaScript, Node.js, React, Kubernetes, PostgreSQL, and Machine Learning.',
    ].join('\n');

    const res = matchResumeToJob(resume, jd);
    expect(res.insufficientJobDescription).toBe(false);
    const matchedNames = res.matched.map((m) => m.keyword);
    expect(matchedNames).toContain('javascript');
    expect(matchedNames).toContain('node.js');
    expect(matchedNames).toContain('react');
    expect(matchedNames).toContain('kubernetes');
    expect(matchedNames).toContain('postgresql');
    expect(matchedNames).toContain('machine learning');
  });

  it('weights required (x3) higher than preferred (x1.5) and computes exact hand-verified score', () => {
    // 1 required skill (Python, count 1 -> weight 3.0) matched,
    // 1 preferred skill (Docker, count 1 -> weight 1.5) missing,
    // filler words are stopwords or unique non-dictionary tokens so only Python & Docker extract.
    const wReq = computeKeywordWeight({ count: 1, sections: new Set(['required']) });
    const wPref = computeKeywordWeight({ count: 1, sections: new Set(['preferred']) });
    expect(wReq).toBe(3);
    expect(wPref).toBe(1.5);

    const resume =
      'Education\nSkills\nPython\nalex@example.com https://github.com/alex\n- Built Python scripts for 100 users.';
    const filler = Array.from({ length: 32 }, () => 'the').join(' ');
    const jd = `Requirements\nPython ${filler}\nPreferred\nDocker`;

    const res = matchResumeToJob(resume, jd);
    expect(res.insufficientJobDescription).toBe(false);
    // matchedWeight = 3, totalWeight = 4.5 => round(100 * 3 / 4.5) = 67
    expect(res.score).toBe(67);
    expect(res.missingPreferred.map((m) => m.keyword)).toContain('docker');
    expect(res.tailoringIdeas.some((t) => t.includes('ONLY if you really have the skill'))).toBe(
      true
    );
  });

  it('processes a 20,000-character resume and JD well under 250ms', () => {
    const chunk =
      'Built distributed backend services using TypeScript, Node.js, PostgreSQL, Redis, Docker, and Kubernetes. ';
    const resume = chunk.repeat(200);
    const jd = `Requirements\n${chunk.repeat(200)}`;

    const start = performance.now();
    const res = matchResumeToJob(resume, jd);
    const elapsed = performance.now() - start;

    expect(res.score).toBeGreaterThan(80);
    expect(elapsed).toBeLessThan(250);
  });
});
