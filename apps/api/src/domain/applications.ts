import {
  isSalaryRangeValid,
  normalizeCompanyName,
  SALARY_RANGE_MESSAGE,
  type ApplicationStatus,
  type CreateApplicationInput,
  type UpdateApplicationInput,
} from '@applyflow/shared';
import type { Transaction } from '../db';
import type { Application } from '../generated/prisma/client';
import { toCalendarDate, toDate } from '../lib/dates';
import { invalidFields, notFound } from '../lib/errors';

const SENT_STATUSES: readonly ApplicationStatus[] = ['APPLIED', 'INTERVIEW', 'OFFER'];

const today = () => toDate(toCalendarDate(new Date()));

/** Finds the user's company by name, ignoring case and spacing, or creates it. */
async function resolveCompany(tx: Transaction, userId: string, name: string) {
  const normalizedName = normalizeCompanyName(name);
  return tx.company.upsert({
    where: { userId_normalizedName: { userId, normalizedName } },
    create: { userId, name: name.replace(/\s+/g, ' '), normalizedName },
    update: {},
  });
}

/** The columns that follow from moving an application to `next`. */
function statusColumns(
  current: { status: ApplicationStatus; appliedAt: Date | null } | null,
  next: ApplicationStatus,
  appliedAt = today(),
) {
  return {
    status: next,
    // An application added as already rejected must have been sent at some point.
    rejectedFrom: next === 'REJECTED' ? (current?.status ?? 'APPLIED') : null,
    ...(SENT_STATUSES.includes(next) && !current?.appliedAt && { appliedAt }),
  };
}

export async function createApplication(
  tx: Transaction,
  userId: string,
  input: CreateApplicationInput,
) {
  const { companyName, status = 'WISHLIST', appliedAt, ...fields } = input;
  const company = await resolveCompany(tx, userId, companyName);
  return tx.application.create({
    data: {
      ...fields,
      ...statusColumns(null, status),
      ...(appliedAt && { appliedAt: toDate(appliedAt) }),
      userId,
      companyId: company.id,
      activities: { create: { type: 'CREATED', toStatus: status } },
    },
  });
}

/** Loads an application the user owns; anyone else's is reported as missing. */
export async function getOwnedApplication(tx: Transaction, userId: string, id: string) {
  const application = await tx.application.findFirst({ where: { id, userId } });
  if (!application) throw notFound('This application');
  return application;
}

export async function changeStatus(
  tx: Transaction,
  application: Application,
  next: ApplicationStatus,
  appliedAt?: Date,
) {
  if (application.status === next) return application;
  return tx.application.update({
    where: { id: application.id },
    data: {
      ...statusColumns(application, next, appliedAt),
      activities: {
        create: { type: 'STATUS_CHANGED', fromStatus: application.status, toStatus: next },
      },
    },
  });
}

export async function updateApplication(
  tx: Transaction,
  userId: string,
  id: string,
  input: UpdateApplicationInput,
) {
  let application = await getOwnedApplication(tx, userId, id);
  // A partial update may send only one end of the range.
  if (!isSalaryRangeValid({ ...application, ...definedOnly(input) })) {
    throw invalidFields({ salaryMax: SALARY_RANGE_MESSAGE });
  }

  const { status, companyName, appliedAt, ...fields } = input;
  if (status) {
    // A date sent along with the move belongs to it, and is not a separate change.
    const date = appliedAt ? toDate(appliedAt) : undefined;
    application = await changeStatus(tx, application, status, date);
  }

  const next: Partial<Application> = definedOnly(fields);
  if (appliedAt !== undefined) next.appliedAt = appliedAt ? toDate(appliedAt) : null;
  if (companyName !== undefined) {
    next.companyId = (await resolveCompany(tx, userId, companyName)).id;
  }

  const changes = Object.entries(next).filter(
    ([key, value]) => !isSame(value, application[key as keyof Application]),
  );
  if (changes.length === 0) return;

  await tx.application.update({
    where: { id },
    data: {
      ...Object.fromEntries(changes),
      activities: {
        create: {
          type: 'UPDATED',
          changedFields: changes.map(([key]) => (key === 'companyId' ? 'company' : key)),
        },
      },
    },
  });
}

/** Marks the application as recently worked on, for sorting and follow-up reminders. */
export async function touchApplication(tx: Transaction, id: string) {
  await tx.application.update({ where: { id }, data: { updatedAt: new Date() } });
}

const isSame = (a: unknown, b: unknown) =>
  a instanceof Date && b instanceof Date ? a.getTime() === b.getTime() : a === b;

function definedOnly<T extends object>(input: T) {
  return Object.fromEntries(Object.entries(input).filter(([, value]) => value !== undefined)) as {
    [K in keyof T]?: Exclude<T[K], undefined>;
  };
}
