// These values mirror the PostgreSQL enums in prisma/schema.prisma.

export const APPLICATION_STATUSES = [
  'WISHLIST',
  'APPLIED',
  'INTERVIEW',
  'OFFER',
  'REJECTED',
] as const;
export type ApplicationStatus = (typeof APPLICATION_STATUSES)[number];

export const WORK_MODES = ['REMOTE', 'HYBRID', 'ONSITE'] as const;
export type WorkMode = (typeof WORK_MODES)[number];

export const SALARY_PERIODS = ['YEAR', 'MONTH', 'HOUR'] as const;
export type SalaryPeriod = (typeof SALARY_PERIODS)[number];

export const INTERVIEW_TYPES = [
  'SCREENING',
  'TECHNICAL',
  'BEHAVIORAL',
  'PANEL',
  'FINAL',
  'OTHER',
] as const;
export type InterviewType = (typeof INTERVIEW_TYPES)[number];

export const INTERVIEW_STATUSES = ['SCHEDULED', 'COMPLETED', 'CANCELLED'] as const;
export type InterviewStatus = (typeof INTERVIEW_STATUSES)[number];

export const ACTIVITY_TYPES = [
  'CREATED',
  'STATUS_CHANGED',
  'UPDATED',
  'NOTE',
  'INTERVIEW_SCHEDULED',
  'INTERVIEW_UPDATED',
  'INTERVIEW_COMPLETED',
  'INTERVIEW_CANCELLED',
  'INTERVIEW_REMOVED',
] as const;
export type ActivityType = (typeof ACTIVITY_TYPES)[number];
