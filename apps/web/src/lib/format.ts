import type { ApplicationSummary } from '@applyflow/shared';

const DAY_MS = 24 * 60 * 60 * 1000;
const pad = (value: number) => String(value).padStart(2, '0');

const calendarDate = (date: Date) =>
  `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;

/** Today in the user's own time zone, as YYYY-MM-DD. */
export const localToday = () => calendarDate(new Date());

/** `new Date('2026-03-01')` would be midnight UTC, which is February in New York. */
export function parseCalendarDate(value: string) {
  const [year = 0, month = 1, day = 1] = value.split('-').map(Number);
  return new Date(year, month - 1, day);
}

/** In December, "3 Jan" is clear without a year. "3 Mar" from two years ago is not. */
const needsYear = (date: Date) => Math.abs(date.getTime() - Date.now()) > 270 * DAY_MS;

/** "3 Mar", with the year only when the date is far away. */
export const formatDate = (date: Date) =>
  date.toLocaleDateString(undefined, {
    day: 'numeric',
    month: 'short',
    ...(needsYear(date) && { year: 'numeric' }),
  });

export const formatCalendarDate = (value: string) => formatDate(parseCalendarDate(value));

export const formatTime = (iso: string) =>
  new Date(iso).toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' });

export const formatDateTime = (iso: string) =>
  `${new Date(iso).toLocaleDateString(undefined, { weekday: 'short' })} ${formatDate(new Date(iso))}, ${formatTime(iso)}`;

export const hasEnded = (startIso: string, minutes: number) =>
  new Date(startIso).getTime() + minutes * 60_000 < Date.now();

function daysFromToday(date: Date) {
  const start = (value: Date) => Date.UTC(value.getFullYear(), value.getMonth(), value.getDate());
  return Math.round((start(date) - start(new Date())) / DAY_MS);
}

/** "Today", "Tomorrow" or "Yesterday"; otherwise null. */
export function nearbyDay(iso: string) {
  const days = daysFromToday(new Date(iso));
  if (Math.abs(days) > 1) return null;
  const word = new Intl.RelativeTimeFormat('en', { numeric: 'auto' }).format(days, 'day');
  return word.charAt(0).toUpperCase() + word.slice(1);
}

export const formatDayHeading = (iso: string) =>
  new Date(iso).toLocaleDateString(undefined, {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    ...(needsYear(new Date(iso)) && { year: 'numeric' }),
  });

/** "Just now", "5 min ago", "3 hr ago", then calendar days. */
export function formatRelative(iso: string) {
  const date = new Date(iso);
  const minutes = Math.floor((Date.now() - date.getTime()) / 60_000);
  if (minutes < 1) return 'Just now';
  if (minutes < 60) return `${minutes} min ago`;
  const days = -daysFromToday(date);
  if (days === 0) return `${Math.floor(minutes / 60)} hr ago`;
  if (days === 1) return 'Yesterday';
  return days < 7 ? `${days} days ago` : formatDate(date);
}

/** The value of a datetime-local input, which has no time zone of its own. */
export const toLocalInput = (date: Date) =>
  `${calendarDate(date)}T${pad(date.getHours())}:${pad(date.getMinutes())}`;

export const fromLocalInput = (value: string) => {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? '' : date.toISOString();
};

type Salary = Pick<
  ApplicationSummary,
  'salaryMin' | 'salaryMax' | 'salaryCurrency' | 'salaryPeriod'
>;
const PERIOD = { YEAR: 'year', MONTH: 'month', HOUR: 'hour' } as const;

/** The compact form ("€78K – €92K / year") is for table cells. */
export function formatSalary(salary: Salary, { compact = false } = {}) {
  const { salaryMin, salaryMax, salaryCurrency, salaryPeriod } = salary;
  if (salaryMin === null && salaryMax === null) return null;
  const amount = new Intl.NumberFormat(undefined, {
    style: 'currency',
    currency: salaryCurrency,
    maximumFractionDigits: compact ? 1 : 0,
    ...(compact && { notation: 'compact', minimumFractionDigits: 0 }),
  });
  const range =
    salaryMin !== null && salaryMax !== null
      ? salaryMin === salaryMax
        ? amount.format(salaryMin)
        : amount.formatRange(salaryMin, salaryMax)
      : salaryMin !== null
        ? `From ${amount.format(salaryMin)}`
        : `Up to ${amount.format(salaryMax ?? 0)}`;
  // No-break spaces keep "/ year" together with the amount before it.
  return `${range}\u00a0/\u00a0${PERIOD[salaryPeriod]}`;
}

export const percent = (part: number, whole: number) =>
  whole === 0 ? '–' : `${Math.round((part / whole) * 100)}%`;

export const plural = (count: number, word: string, plural = `${word}s`) =>
  `${count.toLocaleString()} ${count === 1 ? word : plural}`;

/** Links are stored as http(s) URLs only; anything else is plain text. */
export const isLink = (value: string) => /^https?:\/\//i.test(value);
export const linkHost = (url: string) => {
  try {
    return new URL(url).hostname.replace(/^www\./, '');
  } catch {
    return url;
  }
};
