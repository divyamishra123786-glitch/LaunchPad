const FORMULA_PREFIX_RE = /^[=+\-@\t\r]/;

/**
 * Strip UTF-8 BOM and normalize line endings.
 */
function stripBom(text) {
  const s = typeof text === 'string' ? text : '';
  return s.charCodeAt(0) === 0xfeff ? s.slice(1) : s;
}

/**
 * Detect whether the first non-empty line uses ',' or ';'.
 */
export function detectDelimiter(text) {
  const clean = stripBom(text);
  let inQuotes = false;
  let commas = 0;
  let semis = 0;

  for (let i = 0; i < clean.length; i += 1) {
    const ch = clean[i];
    if (ch === '"') {
      if (inQuotes && clean[i + 1] === '"') {
        i += 1;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (!inQuotes) {
      if (ch === '\n' || ch === '\r') break;
      if (ch === ',') commas += 1;
      if (ch === ';') semis += 1;
    }
  }

  return semis > commas ? ';' : ',';
}

/**
 * RFC 4180-compatible CSV parser supporting BOM, quoted fields, escaped quotes (""),
 * newlines inside quotes, and comma/semicolon delimiter detection.
 */
export function parseCsv(rawText) {
  const text = stripBom(rawText);
  if (!text.trim()) {
    return { delimiter: ',', headers: [], rows: [] };
  }

  const delimiter = detectDelimiter(text);
  const records = [];
  let row = [];
  let field = '';
  let inQuotes = false;

  for (let i = 0; i < text.length; i += 1) {
    const ch = text[i];

    if (inQuotes) {
      if (ch === '"') {
        if (text[i + 1] === '"') {
          field += '"';
          i += 1;
        } else {
          inQuotes = false;
        }
      } else {
        field += ch;
      }
      continue;
    }

    if (ch === '"') {
      inQuotes = true;
    } else if (ch === delimiter) {
      row.push(field);
      field = '';
    } else if (ch === '\r') {
      if (text[i + 1] === '\n') i += 1;
      row.push(field);
      records.push(row);
      row = [];
      field = '';
    } else if (ch === '\n') {
      row.push(field);
      records.push(row);
      row = [];
      field = '';
    } else {
      field += ch;
    }
  }

  if (field.length > 0 || row.length > 0) {
    row.push(field);
    records.push(row);
  }

  // Filter completely empty rows
  const nonEmpty = records.filter((r) => r.some((cell) => cell.trim() !== ''));
  if (nonEmpty.length === 0) {
    return { delimiter, headers: [], rows: [] };
  }

  const headers = nonEmpty[0].map((h) => h.trim());
  const rows = nonEmpty.slice(1);
  return { delimiter, headers, rows };
}

/**
 * Escape a CSV cell value and neutralize spreadsheet formula injection
 * (cells starting with =, +, -, @, tab, or carriage return are prefixed with ').
 */
export function escapeCsvCell(value) {
  let str = value === null || value === undefined ? '' : String(value);
  if (FORMULA_PREFIX_RE.test(str)) {
    str = `'${str}`;
  }
  if (/[",\r\n;]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function buildCsv(headers, rows) {
  const headerLine = headers.map(escapeCsvCell).join(',');
  const dataLines = rows.map((r) => r.map(escapeCsvCell).join(','));
  return [headerLine, ...dataLines].join('\r\n');
}

export const APPLICATION_CSV_FIELDS = [
  { key: 'company', label: 'Company *', aliases: ['company', 'organization', 'employer'] },
  { key: 'role', label: 'Role *', aliases: ['role', 'title', 'position', 'job title'] },
  { key: 'status', label: 'Status', aliases: ['status', 'stage'] },
  { key: 'priority', label: 'Priority', aliases: ['priority'] },
  { key: 'jobType', label: 'Job type', aliases: ['jobtype', 'job type', 'type'] },
  { key: 'workMode', label: 'Work mode', aliases: ['workmode', 'work mode', 'remote'] },
  { key: 'location', label: 'Location', aliases: ['location', 'city'] },
  { key: 'link', label: 'Link', aliases: ['link', 'url', 'job url'] },
  { key: 'deadline', label: 'Deadline', aliases: ['deadline', 'due', 'due date'] },
  { key: 'compensation', label: 'Compensation', aliases: ['compensation', 'salary', 'pay'] },
  { key: 'tags', label: 'Tags', aliases: ['tags', 'labels'] },
  { key: 'notes', label: 'Notes', aliases: ['notes', 'note'] },
];

export const PROBLEM_CSV_FIELDS = [
  { key: 'title', label: 'Title *', aliases: ['title', 'problem', 'name'] },
  { key: 'platform', label: 'Platform', aliases: ['platform', 'site', 'judge'] },
  { key: 'difficulty', label: 'Difficulty', aliases: ['difficulty', 'level'] },
  { key: 'outcome', label: 'Outcome', aliases: ['outcome', 'status', 'result'] },
  { key: 'solvedOn', label: 'Solved on (YYYY-MM-DD)', aliases: ['solvedon', 'solved on', 'date'] },
  { key: 'timeSpentMin', label: 'Time (min)', aliases: ['timespentmin', 'time', 'minutes', 'duration'] },
  { key: 'attempts', label: 'Attempts', aliases: ['attempts', 'tries'] },
  { key: 'topics', label: 'Topics', aliases: ['topics', 'tags', 'topic'] },
  { key: 'url', label: 'URL', aliases: ['url', 'link'] },
  { key: 'notes', label: 'Notes', aliases: ['notes', 'note', 'approach'] },
];

export function autoMapColumns(headers = [], targetFields = []) {
  const mapping = {};
  const normalizedHeaders = headers.map((h) => h.trim().toLowerCase());

  for (const field of targetFields) {
    const idx = normalizedHeaders.findIndex(
      (h) => h === field.key.toLowerCase() || field.aliases.includes(h)
    );
    mapping[field.key] = idx !== -1 ? idx : -1;
  }

  return mapping;
}

export function exportApplicationsCsv(applications = []) {
  const headers = [
    'company',
    'role',
    'status',
    'priority',
    'jobType',
    'workMode',
    'location',
    'link',
    'deadline',
    'compensation',
    'tags',
    'notes',
  ];
  const rows = applications.map((a) => [
    a.company || '',
    a.role || '',
    a.status || '',
    a.priority || '',
    a.jobType || '',
    a.workMode || '',
    a.location || '',
    a.link || '',
    a.deadline ? String(a.deadline).slice(0, 10) : '',
    a.compensation || '',
    Array.isArray(a.tags) ? a.tags.join(';') : '',
    a.notes || '',
  ]);
  return buildCsv(headers, rows);
}

export function exportProblemsCsv(problems = []) {
  const headers = [
    'title',
    'platform',
    'difficulty',
    'outcome',
    'solvedOn',
    'timeSpentMin',
    'attempts',
    'topics',
    'url',
    'notes',
  ];
  const rows = problems.map((p) => [
    p.title || '',
    p.platform || '',
    p.difficulty || '',
    p.outcome || '',
    p.solvedOn || '',
    p.timeSpentMin ?? 0,
    p.attempts ?? 1,
    Array.isArray(p.topics) ? p.topics.join(';') : '',
    p.url || '',
    p.notes || '',
  ]);
  return buildCsv(headers, rows);
}

export function getApplicationCsvTemplate() {
  return buildCsv(
    ['company', 'role', 'status', 'priority', 'jobType', 'workMode', 'location', 'link', 'deadline', 'tags', 'notes'],
    [['Acme Corp', 'SWE Intern', 'wishlist', 'high', 'internship', 'remote', 'Remote', 'https://acme.example.com/jobs/1', '2026-12-31', 'backend;fintech', 'Referred by alumni']]
  );
}

export function getProblemCsvTemplate() {
  return buildCsv(
    ['title', 'platform', 'difficulty', 'outcome', 'solvedOn', 'timeSpentMin', 'attempts', 'topics', 'url', 'notes'],
    [['Two Sum', 'leetcode', 'easy', 'solved', '2026-12-25', '15', '1', 'array;hashmap', 'https://leetcode.com/problems/two-sum/', 'Used complement map']]
  );
}
