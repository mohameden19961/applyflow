import { z } from 'zod';
import {
  INTERVIEW_STATUSES,
  INTERVIEW_TYPES,
  type ApplicationStatus,
  type InterviewStatus,
  type InterviewType,
} from './enums';
import { optionalText } from './fields';

const interviewFields = z.object({
  type: z.enum(INTERVIEW_TYPES),
  /** An instant with an offset, so the server never has to guess a time zone. */
  scheduledAt: z.iso.datetime({ offset: true, error: 'Choose a date and time.' }),
  durationMinutes: z
    .number({ error: 'Enter a duration in minutes.' })
    .int('Use whole minutes.')
    .min(5, 'Use at least 5 minutes.')
    .max(600, 'Use 600 minutes or fewer.'),
  location: optionalText(500),
  interviewers: optionalText(200),
  notes: optionalText(5_000),
});

export const createInterviewSchema = interviewFields.extend({
  applicationId: z.uuid('Choose an application.'),
  /** Also move a Wishlist or Applied application to Interview. */
  advanceStatus: z.boolean().optional(),
});
export type CreateInterviewInput = z.infer<typeof createInterviewSchema>;

export const updateInterviewSchema = interviewFields
  .extend({ status: z.enum(INTERVIEW_STATUSES) })
  .partial();
export type UpdateInterviewInput = z.infer<typeof updateInterviewSchema>;

export const interviewQuerySchema = z.object({
  scope: z.enum(['upcoming', 'past']).default('upcoming'),
});
export type InterviewScope = z.infer<typeof interviewQuerySchema>['scope'];

export interface Interview {
  id: string;
  applicationId: string;
  type: InterviewType;
  status: InterviewStatus;
  scheduledAt: string;
  durationMinutes: number;
  location: string | null;
  interviewers: string | null;
  notes: string | null;
}

export interface InterviewWithApplication extends Interview {
  application: {
    id: string;
    title: string;
    status: ApplicationStatus;
    company: { id: string; name: string };
  };
}
