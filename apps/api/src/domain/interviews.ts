import type { Prisma } from '../generated/prisma/client';

// An interview stays "upcoming" for an hour after it starts, so its meeting link
// is still at hand for someone running late.
const cutoff = () => new Date(Date.now() - 60 * 60 * 1000);

export const isUpcoming = () =>
  ({ status: 'SCHEDULED', scheduledAt: { gte: cutoff() } }) satisfies Prisma.InterviewWhereInput;

export const notUpcoming = () =>
  ({
    OR: [{ status: { not: 'SCHEDULED' } }, { scheduledAt: { lt: cutoff() } }],
  }) satisfies Prisma.InterviewWhereInput;
