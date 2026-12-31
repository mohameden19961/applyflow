import {
  APPLICATION_STATUSES,
  applicationQuerySchema,
  createApplicationSchema,
  createNoteSchema,
  updateApplicationSchema,
  type ApplicationList,
  type ApplicationQuery,
  type ApplicationStatus,
} from '@applyflow/shared';
import { Router } from 'express';
import { db } from '../db';
import {
  createApplication,
  getOwnedApplication,
  touchApplication,
  updateApplication,
} from '../domain/applications';
import { detailInclude, summarySelect, toActivity, toDetail, toSummary } from '../domain/serialize';
import type { Prisma } from '../generated/prisma/client';
import { notFound } from '../lib/errors';
import { parseId, parseInput } from '../lib/validate';
import { currentUser } from '../middleware/authenticate';

const THING = 'This application';

async function loadDetail(userId: string, id: string) {
  const row = await db.application.findFirst({ where: { id, userId }, include: detailInclude });
  if (!row) throw notFound(THING);
  return toDetail(row);
}

/** Every word must appear somewhere, so "acme react" finds React roles at Acme. */
function searchFilter(q: string | undefined): Prisma.ApplicationWhereInput[] {
  const words = q?.split(/\s+/).filter(Boolean).slice(0, 10) ?? [];
  return words.map((word) => {
    // Without escaping, % and _ would act as wildcards.
    const contains = {
      contains: word.replace(/[\\%_]/g, '\\$&'),
      mode: 'insensitive',
    } as const;
    return {
      OR: [
        { title: contains },
        { company: { name: contains } },
        { location: contains },
        { source: contains },
        { jobDescription: contains },
        { notes: contains },
      ],
    };
  });
}

function orderBy({ sort, order }: ApplicationQuery): Prisma.ApplicationOrderByWithRelationInput[] {
  const primary =
    sort === 'company'
      ? { company: { normalizedName: order } }
      : sort === 'appliedAt'
        ? { appliedAt: { sort: order, nulls: 'last' as const } }
        : { [sort]: order };
  // The id makes the order total, so rows never repeat or vanish between pages.
  return [primary, { id: 'desc' }];
}

export const applications = Router();

applications.get('/', async (req, res) => {
  const query = parseInput(applicationQuerySchema, req.query);
  const withoutStatus: Prisma.ApplicationWhereInput = {
    userId: currentUser(req).id,
    ...(query.workMode?.length && { workMode: { in: query.workMode } }),
    ...(query.companyId && { companyId: query.companyId }),
    AND: searchFilter(query.q),
  };
  const where = {
    ...withoutStatus,
    ...(query.status?.length && { status: { in: query.status } }),
  };

  const [rows, groups] = await Promise.all([
    db.application.findMany({
      where,
      select: summarySelect,
      orderBy: orderBy(query),
      skip: (query.page - 1) * query.pageSize,
      take: query.pageSize,
    }),
    db.application.groupBy({ by: ['status'], where: withoutStatus, _count: true }),
  ]);

  const countOf = (status: ApplicationStatus) =>
    groups.find((group) => group.status === status)?._count ?? 0;
  const statusCounts = Object.fromEntries(
    APPLICATION_STATUSES.map((status) => [status, countOf(status)]),
  ) as Record<ApplicationStatus, number>;
  const counted = query.status?.length ? new Set(query.status) : APPLICATION_STATUSES;

  res.json({
    items: rows.map(toSummary),
    total: [...counted].reduce((sum, status) => sum + statusCounts[status], 0),
    page: query.page,
    pageSize: query.pageSize,
    statusCounts,
  } satisfies ApplicationList);
});

applications.post('/', async (req, res) => {
  const input = parseInput(createApplicationSchema, req.body);
  const userId = currentUser(req).id;
  const { id } = await db.$transaction((tx) => createApplication(tx, userId, input));
  res.status(201).json(await loadDetail(userId, id));
});

applications.get('/:id', async (req, res) => {
  res.json(await loadDetail(currentUser(req).id, parseId(req.params.id, THING)));
});

applications.patch('/:id', async (req, res) => {
  const id = parseId(req.params.id, THING);
  const input = parseInput(updateApplicationSchema, req.body);
  const userId = currentUser(req).id;
  await db.$transaction((tx) => updateApplication(tx, userId, id, input));
  res.json(await loadDetail(userId, id));
});

applications.delete('/:id', async (req, res) => {
  const id = parseId(req.params.id, THING);
  const { count } = await db.application.deleteMany({
    where: { id, userId: currentUser(req).id },
  });
  if (count === 0) throw notFound(THING);
  res.status(204).end();
});

applications.post('/:id/notes', async (req, res) => {
  const id = parseId(req.params.id, THING);
  const { body } = parseInput(createNoteSchema, req.body);
  const userId = currentUser(req).id;
  const activity = await db.$transaction(async (tx) => {
    await getOwnedApplication(tx, userId, id);
    await touchApplication(tx, id);
    return tx.activity.create({ data: { applicationId: id, type: 'NOTE', note: body } });
  });
  res.status(201).json(toActivity(activity));
});
