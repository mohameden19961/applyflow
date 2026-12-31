import type {
  Activity as ActivityDto,
  ApplicationDetail,
  ApplicationSummary,
  Company as CompanyDto,
  Interview as InterviewDto,
  InterviewWithApplication,
} from '@applyflow/shared';
import type { Activity, Company, Interview, Prisma } from '../generated/prisma/client';
import { toCalendarDate } from '../lib/dates';

// Explicit mapping keeps internal columns such as userId out of responses.

const companyName = { select: { id: true, name: true } } as const;

export const summarySelect = {
  id: true,
  title: true,
  company: companyName,
  status: true,
  workMode: true,
  location: true,
  source: true,
  salaryMin: true,
  salaryMax: true,
  salaryCurrency: true,
  salaryPeriod: true,
  appliedAt: true,
  createdAt: true,
  updatedAt: true,
} satisfies Prisma.ApplicationSelect;

export const detailInclude = {
  company: companyName,
  interviews: { orderBy: { scheduledAt: 'asc' } },
  // Ids are time-ordered (UUIDv7) and settle ties within one transaction.
  activities: { orderBy: [{ createdAt: 'desc' }, { id: 'desc' }], take: 200 },
} satisfies Prisma.ApplicationInclude;

export const interviewInclude = {
  application: { select: { id: true, title: true, status: true, company: companyName } },
} satisfies Prisma.InterviewInclude;

export const toSummary = (
  row: Prisma.ApplicationGetPayload<{ select: typeof summarySelect }>,
): ApplicationSummary => ({
  id: row.id,
  title: row.title,
  company: { id: row.company.id, name: row.company.name },
  status: row.status,
  workMode: row.workMode,
  location: row.location,
  source: row.source,
  salaryMin: row.salaryMin,
  salaryMax: row.salaryMax,
  salaryCurrency: row.salaryCurrency,
  salaryPeriod: row.salaryPeriod,
  appliedAt: row.appliedAt && toCalendarDate(row.appliedAt),
  createdAt: row.createdAt.toISOString(),
  updatedAt: row.updatedAt.toISOString(),
});

export const toInterview = (row: Interview): InterviewDto => ({
  id: row.id,
  applicationId: row.applicationId,
  type: row.type,
  status: row.status,
  scheduledAt: row.scheduledAt.toISOString(),
  durationMinutes: row.durationMinutes,
  location: row.location,
  interviewers: row.interviewers,
  notes: row.notes,
});

export const toInterviewWithApplication = (
  row: Prisma.InterviewGetPayload<{ include: typeof interviewInclude }>,
): InterviewWithApplication => ({ ...toInterview(row), application: row.application });

export const toActivity = (row: Activity): ActivityDto => ({
  id: row.id,
  type: row.type,
  fromStatus: row.fromStatus,
  toStatus: row.toStatus,
  changedFields: row.changedFields,
  note: row.note,
  interviewType: row.interviewType,
  interviewAt: row.interviewAt?.toISOString() ?? null,
  createdAt: row.createdAt.toISOString(),
});

export const toDetail = (
  row: Prisma.ApplicationGetPayload<{ include: typeof detailInclude }>,
): ApplicationDetail => ({
  ...toSummary(row),
  jobUrl: row.jobUrl,
  jobDescription: row.jobDescription,
  notes: row.notes,
  interviews: row.interviews.map(toInterview),
  activities: row.activities.map(toActivity),
});

export const toCompany = (row: Company & { _count: { applications: number } }): CompanyDto => ({
  id: row.id,
  name: row.name,
  website: row.website,
  industry: row.industry,
  location: row.location,
  notes: row.notes,
  applicationCount: row._count.applications,
  createdAt: row.createdAt.toISOString(),
  updatedAt: row.updatedAt.toISOString(),
});
