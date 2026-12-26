import { describe, it, expect } from 'vitest';
import {
  buildBookmarkletCode,
  isValidHttpUrl,
  parseCaptureParams,
} from '../lib/capture';
import {
  detectDelimiter,
  parseCsv,
  escapeCsvCell,
  buildCsv,
  autoMapColumns,
  exportApplicationsCsv,
  APPLICATION_CSV_FIELDS,
} from '../lib/csv';
import { escapeIcsText, foldIcsLine, generateIcs } from '../lib/ics';

describe('capture utilities', () => {
  it('builds a bookmarklet targeting the given origin', () => {
    const code = buildBookmarkletCode('https://launchpad.example.com');
    expect(code.startsWith('javascript:')).toBe(true);
    expect(code).toContain('https://launchpad.example.com');
    expect(code).toContain('/capture?');
    expect(code).toContain('og:site_name');
  });

  it('validates http/https URLs and rejects unsafe schemes', () => {
    expect(isValidHttpUrl('https://jobs.acme.com/123')).toBe(true);
    expect(isValidHttpUrl('http://localhost:3000/job')).toBe(true);
    expect(isValidHttpUrl('javascript:alert(1)')).toBe(false);
    expect(isValidHttpUrl('data:text/html,hi')).toBe(false);
  });

  it('parses capture query params safely and caps lengths', () => {
    const longText = 'x'.repeat(2500);
    const parsed = parseCaptureParams(
      `?title=${encodeURIComponent('Senior SWE')}&site=${encodeURIComponent('Acme')}&url=${encodeURIComponent('javascript:alert(1)')}&desc=${encodeURIComponent(longText)}`
    );
    expect(parsed.role).toBe('Senior SWE');
    expect(parsed.company).toBe('Acme');
    expect(parsed.link).toBe('');
    expect(parsed.linkError).toMatch(/non-http/i);
    expect(parsed.jobDescription.length).toBe(2000);
  });
});

describe('CSV parser and exporter', () => {
  it('detects comma vs semicolon delimiters outside quotes', () => {
    expect(detectDelimiter('company,role,status\nAcme,SWE,wishlist')).toBe(',');
    expect(detectDelimiter('company;role;status\n"Acme, Inc";SWE;wishlist')).toBe(';');
  });

  it('parses BOM, quoted fields, escaped quotes, and newlines inside quotes', () => {
    const raw =
      '\uFEFFcompany,role,notes\r\n"Acme, ""Global"" Inc",SDE Intern,"Line 1\nLine 2"\r\nBeta,Analyst,Simple';
    const parsed = parseCsv(raw);
    expect(parsed.delimiter).toBe(',');
    expect(parsed.headers).toEqual(['company', 'role', 'notes']);
    expect(parsed.rows).toHaveLength(2);
    expect(parsed.rows[0]).toEqual([
      'Acme, "Global" Inc',
      'SDE Intern',
      'Line 1\nLine 2',
    ]);
    expect(parsed.rows[1]).toEqual(['Beta', 'Analyst', 'Simple']);
  });

  it('escapes formula injection characters (=, +, -, @, tab, cr)', () => {
    expect(escapeCsvCell('=SUM(A1:A2)')).toBe("'=SUM(A1:A2)");
    expect(escapeCsvCell('+1234')).toBe("'+1234");
    expect(escapeCsvCell('-cmd')).toBe("'-cmd");
    expect(escapeCsvCell('@evil')).toBe("'@evil");
    expect(escapeCsvCell('\tindented')).toBe("'\tindented");
    expect(escapeCsvCell('\rcr')).toBe('"\'\rcr"');
    expect(escapeCsvCell('normal, value')).toBe('"normal, value"');
  });

  it('builds CSV and escapes formulas in application exports', () => {
    const csv = exportApplicationsCsv([
      { company: '=cmd()', role: 'Intern', status: 'wishlist', priority: 'high', tags: ['a', 'b'] },
    ]);
    expect(csv).toContain("'=cmd()");
    const built = buildCsv(['a', 'b'], [['1', 'two, three']]);
    expect(built).toBe('a,b\r\n1,"two, three"');
  });

  it('auto-maps CSV headers to target fields', () => {
    const mapping = autoMapColumns(
      ['Company', 'Job Title', 'Status', 'Unknown Col'],
      APPLICATION_CSV_FIELDS
    );
    expect(mapping.company).toBe(0);
    expect(mapping.role).toBe(1);
    expect(mapping.status).toBe(2);
    expect(mapping.priority).toBe(-1);
  });
});

describe('ICS calendar generator', () => {
  it('escapes special characters and folds lines at 75 octets', () => {
    expect(escapeIcsText('a,b;c\\d\ne')).toBe('a\\,b\\;c\\\\d\\ne');
    const longLine = 'DESCRIPTION:' + 'x'.repeat(100);
    const folded = foldIcsLine(longLine);
    const parts = folded.split('\r\n');
    expect(parts.length).toBeGreaterThan(1);
    expect(parts[1].startsWith(' ')).toBe(true);
  });

  it('generates VCALENDAR with all-day and UTC timed events and stable UIDs', () => {
    const ics = generateIcs(
      [
        {
          id: 'deadline-1',
          type: 'deadline',
          date: '2026-05-15',
          allDay: true,
          title: 'Acme Deadline',
        },
        {
          id: 'round-2',
          type: 'round',
          date: '2026-05-16',
          allDay: false,
          scheduledAt: '2026-05-16T14:30:00.000Z',
          title: 'Beta: Tech Screen',
          mode: 'online',
        },
      ],
      new Date('2026-05-01T00:00:00.000Z')
    );

    expect(ics).toContain('BEGIN:VCALENDAR');
    expect(ics).toContain('END:VCALENDAR');
    expect(ics).toContain('UID:deadline-1@launchpad.app');
    expect(ics).toContain('DTSTART;VALUE=DATE:20260515');
    expect(ics).toContain('UID:round-2@launchpad.app');
    expect(ics).toContain('DTSTART:20260516T143000Z');
  });
});
