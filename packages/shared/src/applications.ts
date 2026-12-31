import { z } from 'zod';
import {
  APPLICATION_STATUSES,
  SALARY_PERIODS,
  WORK_MODES,
  type ActivityType,
  type ApplicationStatus,
  type InterviewType,
  type SalaryPeriod,
  type WorkMode,
} from './enums';
import { calendarDate, optionalText, optionalUrl, requiredText } from './fields';
import type { Interview } from './interviews';

const salaryAmount = z
  .number({ error: 'Enter a number.' })
  .int('Use a whole number.')
  .min(0, 'Salary cannot be negative.')
  .max(1_000_000_000, 'That salary is too large.')
  .nullish();

// No `.default()` here: with `.partial()` a default would silently overwrite
// stored values whenever a PATCH leaves the field out.
const applicationFields = z.object({
  title: requiredText('a job title', 160),
  companyName: requiredText('a company', 120),
  status: z.enum(APPLICATION_STATUSES),
  workMode: z.enum(WORK_MODES),
  location: optionalText(120),
  jobUrl: optionalUrl,
  source: optionalText(60),
  salaryMin: salaryAmount,
  salaryMax: salaryAmount,
  salaryCurrency: z
    .string()
    .trim()
    .toUpperCase()
    .regex(/^[A-Z]{3}$/, 'Use a three-letter code, such as USD.'),
  salaryPeriod: z.enum(SALARY_PERIODS),
  jobDescription: optionalText(30_000),
  notes: optionalText(10_000),
  appliedAt: calendarDate.nullish(),
});

export const isSalaryRangeValid = (range: {
  salaryMin?: number | null | undefined;
  salaryMax?: number | null | undefined;
}) => range.salaryMin == null || range.salaryMax == null || range.salaryMin <= range.salaryMax;

export const SALARY_RANGE_MESSAGE = 'The maximum must be at least the minimum.';
const salaryRangeIssue = { path: ['salaryMax'], error: SALARY_RANGE_MESSAGE };

export const createApplicationSchema = applicationFields
  .partial({ status: true, workMode: true, salaryCurrency: true, salaryPeriod: true })
  .refine(isSalaryRangeValid, salaryRangeIssue);
export type CreateApplicationInput = z.infer<typeof createApplicationSchema>;

export const updateApplicationSchema = applicationFields
  .partial()
  .refine(isSalaryRangeValid, salaryRangeIssue);
export type UpdateApplicationInput = z.infer<typeof updateApplicationSchema>;

export const APPLICATION_SORTS = [
  'updatedAt',
  'createdAt',
  'appliedAt',
  'title',
  'company',
] as const;
export type ApplicationSort = (typeof APPLICATION_SORTS)[number];

/** Query strings carry lists as `status=APPLIED,OFFER`. */
const commaSeparated = <T extends z.ZodType>(item: T) =>
  z.preprocess(
    (value) =>
      typeof value === 'string'
        ? value
            .split(',')
            .map((part) => part.trim())
            .filter(Boolean)
        : value,
    z.array(item).optional(),
  );

export const applicationQuerySchema = z.object({
  q: z.string().trim().max(200).optional(),
  status: commaSeparated(z.enum(APPLICATION_STATUSES)),
  workMode: commaSeparated(z.enum(WORK_MODES)),
  companyId: z.uuid().optional(),
  sort: z.enum(APPLICATION_SORTS).default('updatedAt'),
  order: z.enum(['asc', 'desc']).default('desc'),
  page: z.coerce.number().int().min(1).max(10_000).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(25),
});
export type ApplicationQuery = z.infer<typeof applicationQuerySchema>;

export const createNoteSchema = z.object({ body: requiredText('a note', 5_000) });
export type CreateNoteInput = z.infer<typeof createNoteSchema>;

export interface ApplicationSummary {
  id: string;
  title: string;
  company: { id: string; name: string };
  status: ApplicationStatus;
  workMode: WorkMode;
  location: string | null;
  source: string | null;
  salaryMin: number | null;
  salaryMax: number | null;
  salaryCurrency: string;
  salaryPeriod: SalaryPeriod;
  /** YYYY-MM-DD */
  appliedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface Activity {
  id: string;
  type: ActivityType;
  fromStatus: ApplicationStatus | null;
  toStatus: ApplicationStatus | null;
  changedFields: string[];
  note: string | null;
  interviewType: InterviewType | null;
  interviewAt: string | null;
  createdAt: string;
}

export interface ApplicationDetail extends ApplicationSummary {
  jobUrl: string | null;
  jobDescription: string | null;
  notes: string | null;
  interviews: Interview[];
  activities: Activity[];
}

export interface ApplicationList {
  items: ApplicationSummary[];
  total: number;
  page: number;
  pageSize: number;
  /** Totals per status for the current search, ignoring the status filter itself. */
  statusCounts: Record<ApplicationStatus, number>;
}
