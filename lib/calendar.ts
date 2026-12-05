import { Event } from '@/lib/types';

function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

function formatUtcTimestamp(d: Date): string {
  return (
    d.getUTCFullYear().toString() +
    pad2(d.getUTCMonth() + 1) +
    pad2(d.getUTCDate()) +
    'T' +
    pad2(d.getUTCHours()) +
    pad2(d.getUTCMinutes()) +
    pad2(d.getUTCSeconds()) +
    'Z'
  );
}

function formatAllDayDate(d: Date): string {
  return (
    d.getFullYear().toString() +
    pad2(d.getMonth() + 1) +
    pad2(d.getDate())
  );
}

function parseEventDateRange(
  dateStr: string,
  timeStr?: string | null
): { start: Date; end: Date; allDay: boolean } {
  const cleanedDate = dateStr.trim();
  const baseDate = new Date(cleanedDate);

  if (Number.isNaN(baseDate.getTime())) {
    const fallbackStart = new Date();
    fallbackStart.setHours(10, 0, 0, 0);
    const fallbackEnd = new Date(fallbackStart.getTime() + 2 * 60 * 60 * 1000);
    return { start: fallbackStart, end: fallbackEnd, allDay: false };
  }

  if (!timeStr || !timeStr.trim()) {
    const start = new Date(
      baseDate.getFullYear(),
      baseDate.getMonth(),
      baseDate.getDate()
    );
    const end = new Date(
      baseDate.getFullYear(),
      baseDate.getMonth(),
      baseDate.getDate() + 1
    );
    return { start, end, allDay: true };
  }

  const timeMatch = timeStr
    .trim()
    .match(/^(\d{1,2})(?::(\d{2}))?\s*(am|pm)?/i);

  if (!timeMatch) {
    const start = new Date(
      baseDate.getFullYear(),
      baseDate.getMonth(),
      baseDate.getDate(),
      10,
      0,
      0
    );
    return {
      start,
      end: new Date(start.getTime() + 2 * 60 * 60 * 1000),
      allDay: false,
    };
  }

  let hours = Number(timeMatch[1]);
  const minutes = Number(timeMatch[2] || '0');
  const meridiem = timeMatch[3]?.toLowerCase();

  if (meridiem === 'pm' && hours < 12) hours += 12;
  if (meridiem === 'am' && hours === 12) hours = 0;

  const start = new Date(
    baseDate.getFullYear(),
    baseDate.getMonth(),
    baseDate.getDate(),
    hours,
    minutes,
    0
  );
  const end = new Date(start.getTime() + 2 * 60 * 60 * 1000);

  return { start, end, allDay: false };
}

export function getGoogleCalendarUrl(event: Event): string {
  const { start, end, allDay } = parseEventDateRange(event.date, event.time);
  const dates = allDay
    ? `${formatAllDayDate(start)}/${formatAllDayDate(end)}`
    : `${formatUtcTimestamp(start)}/${formatUtcTimestamp(end)}`;

  const details = [
    event.description,
    '',
    `Hosted by IgniteX IoT Club (School of CSA, REVA University)`,
    event.registration_link ? `Registration: ${event.registration_link}` : '',
  ]
    .filter(Boolean)
    .join('\n');

  const params = new URLSearchParams({
    action: 'TEMPLATE',
    text: `${event.title} — IgniteX IoT Club`,
    dates,
    details,
    location: `${event.venue} (${event.mode.toUpperCase()})`,
  });

  return `https://calendar.google.com/calendar/render?${params.toString()}`;
}

function escapeIcsText(text: string): string {
  return text
    .replace(/\\/g, '\\\\')
    .replace(/\n/g, '\\n')
    .replace(/,/g, '\\,')
    .replace(/;/g, '\\;');
}

export function downloadEventIcs(event: Event): void {
  const { start, end, allDay } = parseEventDateRange(event.date, event.time);
  const dtStamp = formatUtcTimestamp(new Date());
  const dtStart = allDay
    ? `DTSTART;VALUE=DATE:${formatAllDayDate(start)}`
    : `DTSTART:${formatUtcTimestamp(start)}`;
  const dtEnd = allDay
    ? `DTEND;VALUE=DATE:${formatAllDayDate(end)}`
    : `DTEND:${formatUtcTimestamp(end)}`;

  const description = [
    event.description,
    'Hosted by IgniteX IoT Club (School of CSA, REVA University)',
    event.registration_link ? `Registration: ${event.registration_link}` : '',
  ]
    .filter(Boolean)
    .join('\n');

  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//IgniteX IoT Club//Events//EN',
    'CALSCALE:GREGORIAN',
    'BEGIN:VEVENT',
    `UID:${event.id}@ignitexiot.edu`,
    `DTSTAMP:${dtStamp}`,
    dtStart,
    dtEnd,
    `SUMMARY:${escapeIcsText(`${event.title} — IgniteX IoT Club`)}`,
    `DESCRIPTION:${escapeIcsText(description)}`,
    `LOCATION:${escapeIcsText(`${event.venue} (${event.mode.toUpperCase()})`)}`,
    'END:VEVENT',
    'END:VCALENDAR',
  ];

  const blob = new Blob([lines.join('\r\n')], {
    type: 'text/calendar;charset=utf-8',
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  const slug =
    event.title
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '') || 'ignitex-event';
  a.href = url;
  a.download = `${slug}.ics`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

