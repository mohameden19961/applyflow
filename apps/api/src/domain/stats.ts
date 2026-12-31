import {
  APPLICATION_STATUSES,
  WEEKS_SHOWN,
  type ApplicationStatus,
  type DashboardStats,
  type SourcePerformance,
} from '@applyflow/shared';
import { addDays, startOfWeek, toCalendarDate } from '../lib/dates';

export interface StatusGroup {
  status: ApplicationStatus;
  rejectedFrom: ApplicationStatus | null;
  source: string | null;
  count: number;
}

/** The furthest stage an application got to, looking past a final rejection. */
const furthestStage = ({ status, rejectedFrom }: StatusGroup) =>
  status === 'REJECTED' ? (rejectedFrom ?? 'APPLIED') : status;

type Funnel = Pick<
  DashboardStats,
  'total' | 'byStatus' | 'submitted' | 'reachedInterview' | 'reachedOffer' | 'sources'
>;

export function summarizeFunnel(groups: StatusGroup[]): Funnel {
  const byStatus = Object.fromEntries(APPLICATION_STATUSES.map((status) => [status, 0])) as Record<
    ApplicationStatus,
    number
  >;
  const sources = new Map<string, SourcePerformance>();
  const funnel = { total: 0, submitted: 0, reachedInterview: 0, reachedOffer: 0 };

  for (const group of groups) {
    byStatus[group.status] += group.count;
    funnel.total += group.count;

    const stage = furthestStage(group);
    if (stage === 'WISHLIST') continue;
    const interviewed = stage === 'INTERVIEW' || stage === 'OFFER';
    funnel.submitted += group.count;
    if (interviewed) funnel.reachedInterview += group.count;
    if (stage === 'OFFER') funnel.reachedOffer += group.count;

    // "LinkedIn" and "linkedin" are one source.
    const key = group.source?.toLowerCase() ?? '';
    const source = sources.get(key) ?? {
      source: group.source,
      submitted: 0,
      reachedInterview: 0,
    };
    source.submitted += group.count;
    if (interviewed) source.reachedInterview += group.count;
    sources.set(key, source);
  }

  return {
    ...funnel,
    byStatus,
    sources: [...sources.values()].sort((a, b) => b.submitted - a.submitted),
  };
}

export const firstWeekShown = (today: Date) => addDays(startOfWeek(today), -7 * (WEEKS_SHOWN - 1));

/** One entry per week, including the empty ones. */
export function countByWeek(
  days: { date: Date; count: number }[],
  today: Date,
): DashboardStats['weekly'] {
  const first = firstWeekShown(today);
  const weeks = Array.from({ length: WEEKS_SHOWN }, (_, index) => ({
    weekStart: toCalendarDate(addDays(first, index * 7)),
    count: 0,
  }));
  for (const { date, count } of days) {
    const weekStart = toCalendarDate(startOfWeek(date));
    const week = weeks.find((candidate) => candidate.weekStart === weekStart);
    if (week) week.count += count;
  }
  return weeks;
}
