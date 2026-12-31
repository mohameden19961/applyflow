import {
  createInterviewSchema,
  interviewQuerySchema,
  updateInterviewSchema,
  type ActivityType,
  type InterviewStatus,
} from '@applyflow/shared';
import { Router } from 'express';
import { db, type Transaction } from '../db';
import { changeStatus, getOwnedApplication, touchApplication } from '../domain/applications';
import { isUpcoming, notUpcoming } from '../domain/interviews';
import { interviewInclude, toInterviewWithApplication } from '../domain/serialize';
import type { Interview } from '../generated/prisma/client';
import { notFound } from '../lib/errors';
import { parseId, parseInput } from '../lib/validate';
import { currentUser } from '../middleware/authenticate';

const THING = 'This interview';

async function loadInterview(userId: string, id: string) {
  const row = await db.interview.findFirst({
    where: { id, application: { userId } },
    include: interviewInclude,
  });
  if (!row) throw notFound(THING);
  return toInterviewWithApplication(row);
}

async function getOwnedInterview(tx: Transaction, userId: string, id: string) {
  const interview = await tx.interview.findFirst({ where: { id, application: { userId } } });
  if (!interview) throw notFound(THING);
  return interview;
}

/** Adds an interview event to the application's history. */
async function record(tx: Transaction, type: ActivityType, interview: Interview) {
  await tx.activity.create({
    data: {
      applicationId: interview.applicationId,
      type,
      interviewType: interview.type,
      interviewAt: interview.scheduledAt,
    },
  });
  await touchApplication(tx, interview.applicationId);
}

const STATUS_ACTIVITY: Record<InterviewStatus, ActivityType> = {
  SCHEDULED: 'INTERVIEW_SCHEDULED',
  COMPLETED: 'INTERVIEW_COMPLETED',
  CANCELLED: 'INTERVIEW_CANCELLED',
};

export const interviews = Router();

interviews.get('/', async (req, res) => {
  const { scope } = parseInput(interviewQuerySchema, req.query);
  const rows = await db.interview.findMany({
    where: {
      application: { userId: currentUser(req).id },
      ...(scope === 'upcoming' ? isUpcoming() : notUpcoming()),
    },
    include: interviewInclude,
    orderBy: { scheduledAt: scope === 'upcoming' ? 'asc' : 'desc' },
    take: 200,
  });
  res.json({ items: rows.map(toInterviewWithApplication) });
});

interviews.post('/', async (req, res) => {
  const { applicationId, advanceStatus, ...fields } = parseInput(createInterviewSchema, req.body);
  const userId = currentUser(req).id;
  const { id } = await db.$transaction(async (tx) => {
    const application = await getOwnedApplication(tx, userId, applicationId);
    const interview = await tx.interview.create({ data: { ...fields, applicationId } });
    await record(tx, 'INTERVIEW_SCHEDULED', interview);
    if (advanceStatus && ['WISHLIST', 'APPLIED'].includes(application.status)) {
      await changeStatus(tx, application, 'INTERVIEW');
    }
    return interview;
  });
  res.status(201).json(await loadInterview(userId, id));
});

interviews.patch('/:id', async (req, res) => {
  const id = parseId(req.params.id, THING);
  const input = parseInput(updateInterviewSchema, req.body);
  const userId = currentUser(req).id;
  await db.$transaction(async (tx) => {
    const before = await getOwnedInterview(tx, userId, id);
    const after = await tx.interview.update({ where: { id }, data: input });
    const type =
      after.status === before.status ? 'INTERVIEW_UPDATED' : STATUS_ACTIVITY[after.status];
    await record(tx, type, after);
  });
  res.json(await loadInterview(userId, id));
});

interviews.delete('/:id', async (req, res) => {
  const id = parseId(req.params.id, THING);
  const userId = currentUser(req).id;
  await db.$transaction(async (tx) => {
    const interview = await getOwnedInterview(tx, userId, id);
    await tx.interview.delete({ where: { id } });
    await record(tx, 'INTERVIEW_REMOVED', interview);
  });
  res.status(204).end();
});
