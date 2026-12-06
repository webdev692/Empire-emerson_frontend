/** A weekly public session uses a local clock and IANA time zone, never a fixed EST offset. */
export interface ScheduledClass {
  day: string;
  startLocal: string;
  endLocal: string;
  timezone: string;
  effectiveDate: string;
  firstOccurrence?: string;
}

const dayNames = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

function zonedParts(date: Date, timeZone: string) {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone, year: 'numeric', month: '2-digit', day: '2-digit',
    hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23',
  }).formatToParts(date);
  const value = (name: Intl.DateTimeFormatPartTypes) => Number(parts.find(part => part.type === name)?.value);
  return { year: value('year'), month: value('month'), day: value('day'), hour: value('hour'), minute: value('minute'), second: value('second') };
}

export function classLocalDate(now = new Date(), timeZone = 'America/New_York') {
  const { year, month, day } = zonedParts(now, timeZone);
  return `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

function addDays(localDate: string, days: number) {
  const date = new Date(`${localDate}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

/** Resolve the supplied wall-clock time using the offset for that calendar date. */
function localInstant(localDate: string, localTime: string, timeZone: string) {
  const [year, month, day] = localDate.split('-').map(Number);
  const [hour, minute] = localTime.split(':').map(Number);
  const target = Date.UTC(year, month - 1, day, hour, minute);
  let instant = target;
  for (let attempt = 0; attempt < 4; attempt++) {
    const observed = zonedParts(new Date(instant), timeZone);
    const correction = target - Date.UTC(observed.year, observed.month - 1, observed.day, observed.hour, observed.minute, observed.second);
    if (correction === 0) return new Date(instant);
    instant += correction;
  }
  throw new Error('The class time cannot be resolved in its time zone.');
}

export function getNextClassSession(item: ScheduledClass, now = new Date()) {
  if (!Number.isFinite(now.getTime())) throw new Error('A valid current date is required.');
  const weekday = dayNames.indexOf(item.day);
  if (weekday < 0) throw new Error('A valid class weekday is required.');
  let localDate = [classLocalDate(now, item.timezone), item.effectiveDate, item.firstOccurrence || item.effectiveDate].sort().at(-1)!;
  const currentDay = new Date(`${localDate}T00:00:00Z`).getUTCDay();
  localDate = addDays(localDate, (weekday - currentDay + 7) % 7);
  let start = localInstant(localDate, item.startLocal, item.timezone);
  if (start.getTime() <= now.getTime()) {
    localDate = addDays(localDate, 7);
    start = localInstant(localDate, item.startLocal, item.timezone);
  }
  const endDate = item.endLocal <= item.startLocal ? addDays(localDate, 1) : localDate;
  return { localDate, start, end: localInstant(endDate, item.endLocal, item.timezone) };
}

export function formatNextClassDate(item: ScheduledClass, now = new Date()) {
  return new Intl.DateTimeFormat('en-US', { timeZone: item.timezone, month: 'short', day: 'numeric' }).format(getNextClassSession(item, now).start);
}

export function buildClassCalendarLink(item: ScheduledClass & { title: string; description: string; registrationUrl: string }, now = new Date()) {
  const { start, end } = getNextClassSession(item, now);
  const stamp = (date: Date) => date.toISOString().replace(/[-:]/g, '').replace('.000', '');
  const query = new URLSearchParams({
    action: 'TEMPLATE', text: item.title,
    details: `${item.description}\n\nWeekly class in Eastern Time (${item.timezone}).\nRegister on Eventbrite: ${item.registrationUrl}\nAdding this reminder does not register you for the class.`,
    dates: `${stamp(start)}/${stamp(end)}`, ctz: item.timezone,
  });
  return `https://calendar.google.com/calendar/render?${query}`;
}
