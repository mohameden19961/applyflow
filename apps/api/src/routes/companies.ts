import {
  companyQuerySchema,
  createCompanySchema,
  normalizeCompanyName,
  updateCompanySchema,
  type CompanyDetail,
} from '@applyflow/shared';
import { Router } from 'express';
import { db } from '../db';
import { summarySelect, toCompany, toSummary } from '../domain/serialize';
import { Prisma } from '../generated/prisma/client';
import { ApiError, notFound } from '../lib/errors';
import { parseId, parseInput } from '../lib/validate';
import { currentUser } from '../middleware/authenticate';

const THING = 'This company';
const withCount = { _count: { select: { applications: true } } } as const;

const nameColumns = (name: string) => ({
  name: name.replace(/\s+/g, ' '),
  normalizedName: normalizeCompanyName(name),
});

/** Runs a write and turns a clash on the unique name into a readable error. */
async function withUniqueName<T>(write: Promise<T>): Promise<T> {
  try {
    return await write;
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
      const message = 'You already have a company with this name.';
      throw new ApiError(409, 'CONFLICT', message, { name: message });
    }
    throw error;
  }
}

export const companies = Router();

companies.get('/', async (req, res) => {
  const { q } = parseInput(companyQuerySchema, req.query);
  const rows = await db.company.findMany({
    where: {
      userId: currentUser(req).id,
      ...(q && {
        normalizedName: { contains: normalizeCompanyName(q).replace(/[\\%_]/g, '\\$&') },
      }),
    },
    include: withCount,
    orderBy: { normalizedName: 'asc' },
  });
  res.json({ items: rows.map(toCompany) });
});

companies.post('/', async (req, res) => {
  const { name, ...fields } = parseInput(createCompanySchema, req.body);
  const row = await withUniqueName(
    db.company.create({
      data: { ...fields, ...nameColumns(name), userId: currentUser(req).id },
      include: withCount,
    }),
  );
  res.status(201).json(toCompany(row));
});

companies.get('/:id', async (req, res) => {
  const row = await db.company.findFirst({
    where: { id: parseId(req.params.id, THING), userId: currentUser(req).id },
    include: {
      ...withCount,
      applications: { select: summarySelect, orderBy: { updatedAt: 'desc' } },
    },
  });
  if (!row) throw notFound(THING);
  res.json({
    ...toCompany(row),
    applications: row.applications.map(toSummary),
  } satisfies CompanyDetail);
});

companies.patch('/:id', async (req, res) => {
  const id = parseId(req.params.id, THING);
  const { name, ...fields } = parseInput(updateCompanySchema, req.body);
  const row = await withUniqueName(
    db.company.update({
      where: { id, userId: currentUser(req).id },
      data: { ...fields, ...(name !== undefined && nameColumns(name)) },
      include: withCount,
    }),
  );
  res.json(toCompany(row));
});

companies.delete('/:id', async (req, res) => {
  const where = { id: parseId(req.params.id, THING), userId: currentUser(req).id };
  const company = await db.company.findFirst({ where, include: withCount });
  if (!company) throw notFound(THING);

  const count = company._count.applications;
  if (count > 0) {
    throw new ApiError(
      409,
      'CONFLICT',
      `${company.name} still has ${count} ${count === 1 ? 'application' : 'applications'}. Delete or move them first.`,
    );
  }
  await db.company.delete({ where });
  res.status(204).end();
});
