/**
 * Pure utilities for the LaunchPad job-page capture bookmarklet and /capture route.
 */

export const MAX_CAPTURE_COMPANY = 100;
export const MAX_CAPTURE_ROLE = 120;
export const MAX_CAPTURE_LINK = 500;
export const MAX_CAPTURE_DESC = 2000;
export const CAPTURE_STORAGE_KEY = 'launchpad:pendingCapture';

/**
 * Build a self-contained bookmarklet string that collects document.title,
 * location.href, og:site_name, and selected text (up to 2000 chars) and
 * opens LaunchPad at /capture with query parameters.
 */
export function buildBookmarkletCode(origin) {
  let safeOrigin = '';
  try {
    const parsed = new URL(String(origin || '').trim());
    if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
      safeOrigin = parsed.origin;
    }
  } catch {
    safeOrigin = '';
  }

  if (!safeOrigin) {
    throw new Error('Valid http or https origin is required to build bookmarklet');
  }

  const fnBody =
    `(function(){` +
    `var og=document.querySelector('meta[property="og:site_name"]');` +
    `var site=og&&og.content?og.content:'';` +
    `var sel=window.getSelection?String(window.getSelection()):'';` +
    `var q=new URLSearchParams({` +
    `title:String(document.title||'').slice(0,200),` +
    `url:String(location.href||'').slice(0,500),` +
    `site:String(site).slice(0,100),` +
    `desc:sel.trim().slice(0,2000)` +
    `});` +
    `window.open(${JSON.stringify(safeOrigin)}+'/capture?'+q.toString(),'_blank','noopener,noreferrer');` +
    `})();`;

  return `javascript:${fnBody}`;
}

export function isValidHttpUrl(rawUrl) {
  if (typeof rawUrl !== 'string' || !rawUrl.trim()) return false;
  try {
    const parsed = new URL(rawUrl.trim());
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

/**
 * Parse untrusted query parameters from /capture into sanitized form fields.
 */
export function parseCaptureParams(searchString = '') {
  const params = new URLSearchParams(
    typeof searchString === 'string' ? searchString : ''
  );

  const rawTitle = (params.get('title') || '').trim();
  const rawUrl = (params.get('url') || '').trim();
  const rawSite = (params.get('site') || '').trim();
  const rawDesc = (params.get('desc') || '').trim();

  let company = rawSite.slice(0, MAX_CAPTURE_COMPANY);
  let role = rawTitle.slice(0, MAX_CAPTURE_ROLE);

  // If title looks like "Role - Company" or "Role | Company", try a gentle split
  if (!company && rawTitle) {
    for (const sep of [' — ', ' - ', ' | ', ' at ']) {
      const idx = rawTitle.indexOf(sep);
      if (idx > 0) {
        role = rawTitle.slice(0, idx).trim().slice(0, MAX_CAPTURE_ROLE);
        company = rawTitle.slice(idx + sep.length).trim().slice(0, MAX_CAPTURE_COMPANY);
        break;
      }
    }
  }

  let link = '';
  let linkError = '';
  if (rawUrl) {
    if (isValidHttpUrl(rawUrl)) {
      link = rawUrl.slice(0, MAX_CAPTURE_LINK);
    } else {
      linkError = 'Ignored non-http/https URL from capture parameters.';
    }
  }

  const jobDescription = rawDesc.slice(0, MAX_CAPTURE_DESC);

  return {
    company,
    role,
    link,
    jobDescription,
    linkError,
    hasAny: Boolean(company || role || link || jobDescription),
  };
}
