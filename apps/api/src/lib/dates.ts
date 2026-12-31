const DAY_MS = 24 * 60 * 60 * 1000;

// Calendar dates (YYYY-MM-DD) are represented as midnight UTC, which is how Prisma
// reads and writes PostgreSQL `date` columns.
export const toDate = (calendarDate: string) => new Date(`${calendarDate}T00:00:00Z`);
export const toCalendarDate = (date: Date) => date.toISOString().slice(0, 10);
export const addDays = (date: Date, days: number) => new Date(date.getTime() + days * DAY_MS);

/** The Monday on or before the given date. */
export const startOfWeek = (date: Date) => addDays(date, -((date.getUTCDay() + 6) % 7));
