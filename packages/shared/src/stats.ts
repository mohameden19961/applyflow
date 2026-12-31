import { z } from 'zod';
import type { Activity, ApplicationSummary } from './applications';
import type { ApplicationStatus } from './enums';
import { calendarDate } from './fields';
import type { InterviewWithApplication } from './interviews';

/** The browser sends its own date, so "this week" matches the user's calendar. */
export const statsQuerySchema = z.object({ today: calendarDate.optional() });

export const FOLLOW_UP_AFTER_DAYS = 14;
export const WEEKS_SHOWN = 12;

export interface SourcePerformance {
  /** `null` groups applications without a source. */
  source: string | null;
  submitted: number;
  reachedInterview: number;
}

export interface DashboardStats {
  total: number;
  byStatus: Record<ApplicationStatus, number>;
  /** Every application that was actually sent. */
  submitted: number;
  /** Submitted applications that got to an interview, including later rejections. */
  reachedInterview: number;
  reachedOffer: number;
  /** Oldest first; `weekStart` is a Monday. */
  weekly: { weekStart: string; count: number }[];
  sources: SourcePerformance[];
  upcomingInterviews: InterviewWithApplication[];
  /** Applied, with no change for FOLLOW_UP_AFTER_DAYS or more. */
  followUps: ApplicationSummary[];
  recentActivity: (Activity & {
    application: { id: string; title: string; company: { name: string } };
  })[];
}
