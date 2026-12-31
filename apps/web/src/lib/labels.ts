import type {
  ApplicationStatus,
  InterviewStatus,
  InterviewType,
  SalaryPeriod,
  WorkMode,
} from '@applyflow/shared';

export const STATUS_LABEL: Record<ApplicationStatus, string> = {
  WISHLIST: 'Wishlist',
  APPLIED: 'Applied',
  INTERVIEW: 'Interview',
  OFFER: 'Offer',
  REJECTED: 'Rejected',
};

export const WORK_MODE_LABEL: Record<WorkMode, string> = {
  REMOTE: 'Remote',
  HYBRID: 'Hybrid',
  ONSITE: 'On-site',
};

export const SALARY_PERIOD_LABEL: Record<SalaryPeriod, string> = {
  YEAR: 'per year',
  MONTH: 'per month',
  HOUR: 'per hour',
};

export const INTERVIEW_TYPE_LABEL: Record<InterviewType, string> = {
  SCREENING: 'Screening call',
  TECHNICAL: 'Technical interview',
  BEHAVIORAL: 'Behavioral interview',
  PANEL: 'Panel interview',
  FINAL: 'Final interview',
  OTHER: 'Interview',
};

export const INTERVIEW_STATUS_LABEL: Record<InterviewStatus, string> = {
  SCHEDULED: 'Scheduled',
  COMPLETED: 'Completed',
  CANCELLED: 'Cancelled',
};

/** Names for the columns listed in an "updated" history entry. */
export const FIELD_LABEL: Record<string, string> = {
  title: 'job title',
  company: 'company',
  workMode: 'work mode',
  location: 'location',
  jobUrl: 'job link',
  source: 'source',
  salaryMin: 'minimum salary',
  salaryMax: 'maximum salary',
  salaryCurrency: 'currency',
  salaryPeriod: 'pay period',
  jobDescription: 'job description',
  notes: 'notes',
  appliedAt: 'applied date',
};
