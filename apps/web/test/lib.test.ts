import { describe, expect, it } from 'vitest';
import {
  formatRelative,
  formatSalary,
  fromLocalInput,
  parseCalendarDate,
  percent,
  toLocalInput,
} from '../src/lib/format';
import { safeNext } from '../src/lib/navigation';
import { withoutDetails } from '../src/lib/speed-insights';
import { axisTicks } from '../src/lib/ticks';

// The test runner's time zone is America/New_York (see vite.config.ts), where a
// calendar date parsed as UTC would land on the day before.
describe('dates', () => {
  it('keeps a calendar date on its own day', () => {
    const date = parseCalendarDate('2026-03-01');
    expect([date.getFullYear(), date.getMonth(), date.getDate()]).toEqual([2026, 2, 1]);
  });

  it('converts between local inputs and instants', () => {
    expect(fromLocalInput('2026-01-15T10:00')).toBe('2026-01-15T15:00:00.000Z');
    expect(toLocalInput(new Date('2026-07-15T14:30:00Z'))).toBe('2026-07-15T10:30');
    expect(fromLocalInput('')).toBe('');
  });

  it('describes recent times in words', () => {
    const ago = (ms: number) => formatRelative(new Date(Date.now() - ms).toISOString());
    expect(ago(5_000)).toBe('Just now');
    expect(ago(5 * 60_000)).toBe('5 min ago');
    expect(ago(3 * 24 * 60 * 60_000)).toMatch(/^[34] days ago$/);
  });
});

describe('formatSalary', () => {
  const base = { salaryCurrency: 'USD', salaryPeriod: 'YEAR' } as const;
  it('handles ranges and open ends', () => {
    expect(formatSalary({ ...base, salaryMin: null, salaryMax: null })).toBeNull();
    expect(formatSalary({ ...base, salaryMin: 50_000, salaryMax: null })).toBe(
      'From $50,000\u00a0/\u00a0year',
    );
    expect(formatSalary({ ...base, salaryMin: 0, salaryMax: 60_000 })).toMatch(/\$0.*60,000/);
    expect(formatSalary({ ...base, salaryMin: 60_000, salaryMax: 60_000 })).toBe(
      '$60,000\u00a0/\u00a0year',
    );
  });
});

describe('percent', () => {
  it('does not divide by zero', () => {
    expect(percent(0, 0)).toBe('–');
    expect(percent(1, 3)).toBe('33%');
  });
});

describe('axisTicks', () => {
  it.each([
    [0, [0, 1]],
    [1, [0, 1]],
    [3, [0, 1, 2, 3]],
    [7, [0, 2, 4, 6, 8]],
    [48, [0, 20, 40, 60]],
  ])('covers a maximum of %i with whole numbers', (max, ticks) => {
    expect(axisTicks(max)).toEqual(ticks);
  });
});

describe('safeNext', () => {
  it('only allows paths inside the app', () => {
    expect(safeNext('/applications?status=OFFER')).toBe('/applications?status=OFFER');
    for (const unsafe of [null, '', 'https://evil.example', '//evil.example', '/\\evil.example']) {
      expect(safeNext(unsafe)).toBe('/');
    }
  });
});

describe('withoutDetails', () => {
  it.each([
    ['/applications/0b7c2f3e-1d5a?tab=notes#top', '/applications/[id]'],
    ['/companies/0b7c2f3e-1d5a', '/companies/[id]'],
    ['/applications?q=salary+at+acme&status=OFFER', '/applications'],
    ['/login?next=%2Fapplications%2F0b7c2f3e-1d5a', '/login'],
    ['/', '/'],
  ])('reports %s as %s', (address, page) => {
    const measured = { type: 'vital', url: `https://app.example.com${address}` };
    expect(withoutDetails(measured)).toEqual({
      type: 'vital',
      url: `https://app.example.com${page}`,
    });
  });
});
