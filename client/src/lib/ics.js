import { addDays } from './dateStrings';

/**
 * Escape text values per RFC 5545 section 3.3.11.
 */
export function escapeIcsText(value) {
  return String(value ?? '')
    .replace(/\\/g, '\\\\')
    .replace(/\r\n/g, '\n')
    .replace(/\r/g, '\n')
    .replace(/\n/g, '\\n')
    .replace(/;/g, '\\;')
    .replace(/,/g, '\\,');
}

/**
 * Fold a single iCalendar content line so no line exceeds 75 UTF-8 octets,
 * using CRLF + single space continuation per RFC 5545 section 3.1.
 */
export function foldIcsLine(line) {
  const encoder = new TextEncoder();
  const str = String(line ?? '');
  if (encoder.encode(str).length <= 75) {
    return str;
  }

  const parts = [];
  let current = '';
  let currentBytes = 0;
  let limit = 75;

  for (const ch of str) {
    const chBytes = encoder.encode(ch).length;
    if (currentBytes + chBytes > limit && current.length > 0) {
      parts.push(current);
      current = ` ${ch}`;
      currentBytes = 1 + chBytes;
      limit = 75;
    } else {
      current += ch;
      currentBytes += chBytes;
    }
  }
  if (current) {
    parts.push(current);
  }
  return parts.join('\r\n');
}

function formatUtcTimestamp(isoOrDate) {
  const d = new Date(isoOrDate);
  const y = String(d.getUTCFullYear()).padStart(4, '0');
  const m = String(d.getUTCMonth() + 1).padStart(2, '0');
  const day = String(d.getUTCDate()).padStart(2, '0');
  const hh = String(d.getUTCHours()).padStart(2, '0');
  const mm = String(d.getUTCMinutes()).padStart(2, '0');
  const ss = String(d.getUTCSeconds()).padStart(2, '0');
  return `${y}${m}${day}T${hh}${mm}${ss}Z`;
}

function toCompactDate(dateStr) {
  return String(dateStr).replace(/-/g, '');
}

/**
 * Generate an RFC 5545 .ics calendar string from LaunchPad calendar items.
 */
export function generateIcs(items = [], now = new Date()) {
  const dtstamp = formatUtcTimestamp(now);
  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//LaunchPad//Placement Command Center//EN',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
  ];

  for (const item of items) {
    const uid = `${item.id || `${item.type}-${item.date}`}@launchpad.app`;
    const summary = escapeIcsText(item.title || 'LaunchPad Event');
    const description = escapeIcsText(
      item.mode ? `${item.company || ''} (${item.mode})` : `${item.company || ''} - ${item.role || ''}`
    );

    lines.push('BEGIN:VEVENT');
    lines.push(foldIcsLine(`UID:${uid}`));
    lines.push(`DTSTAMP:${dtstamp}`);

    if (item.allDay !== false && !item.scheduledAt) {
      const startCompact = toCompactDate(item.date);
      const endCompact = toCompactDate(addDays(item.date, 1));
      lines.push(`DTSTART;VALUE=DATE:${startCompact}`);
      lines.push(`DTEND;VALUE=DATE:${endCompact}`);
    } else {
      const startDate = new Date(item.scheduledAt || `${item.date}T09:00:00Z`);
      const endDate = new Date(startDate.getTime() + 60 * 60 * 1000);
      lines.push(`DTSTART:${formatUtcTimestamp(startDate)}`);
      lines.push(`DTEND:${formatUtcTimestamp(endDate)}`);
    }

    lines.push(foldIcsLine(`SUMMARY:${summary}`));
    if (description) {
      lines.push(foldIcsLine(`DESCRIPTION:${description}`));
    }
    lines.push('END:VEVENT');
  }

  lines.push('END:VCALENDAR');
  return `${lines.join('\r\n')}\r\n`;
}
