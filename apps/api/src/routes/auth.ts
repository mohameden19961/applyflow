import {
  changePasswordSchema,
  deleteAccountSchema,
  loginSchema,
  registerSchema,
  updateProfileSchema,
  type User as UserDto,
} from '@applyflow/shared';
import { Router } from 'express';
import { db } from '../db';
import { Prisma, type User } from '../generated/prisma/client';
import { ApiError, invalidFields } from '../lib/errors';
import { hashPassword, verifyPassword } from '../lib/password';
import { clearRateLimit, consumeRateLimit, visitorNetwork } from '../lib/rate-limit';
import { endSession, startSession } from '../lib/session';
import { parseInput } from '../lib/validate';
import { authenticate, currentUser } from '../middleware/authenticate';

const MINUTE = 60;

const toDto = (user: User): UserDto => ({
  id: user.id,
  name: user.name,
  email: user.email,
  createdAt: user.createdAt.toISOString(),
});

/** Re-checks the password before a sensitive change. */
async function confirmPassword(user: User, password: string, field: string) {
  const key = `password:${user.id}`;
  await consumeRateLimit(key, { max: 10, windowSeconds: 15 * MINUTE });
  if (!(await verifyPassword(user.passwordHash, password))) {
    throw invalidFields({ [field]: 'That password is not correct.' });
  }
  await clearRateLimit(key);
}

export const auth = Router();

auth.post('/register', async (req, res) => {
  const input = parseInput(registerSchema, req.body);
  await consumeRateLimit(`register:${visitorNetwork(req.ip)}`, {
    max: 20,
    windowSeconds: 60 * MINUTE,
  });

  const passwordHash = await hashPassword(input.password);
  try {
    const user = await db.user.create({
      data: { name: input.name, email: input.email, passwordHash },
    });
    await startSession(res, user);
    res.status(201).json({ user: toDto(user) });
  } catch (error) {
    // Relying on the unique index also covers two sign-ups at the same moment.
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
      throw new ApiError(409, 'CONFLICT', 'An account with this email already exists.', {
        email: 'An account with this email already exists.',
      });
    }
    throw error;
  }
});

auth.post('/login', async (req, res) => {
  const input = parseInput(loginSchema, req.body);
  const visitor = visitorNetwork(req.ip);
  const accountKey = `login:${visitor}:${input.email}`;
  await consumeRateLimit(`login:${visitor}`, { max: 60, windowSeconds: 15 * MINUTE });
  await consumeRateLimit(accountKey, { max: 10, windowSeconds: 15 * MINUTE });

  const user = await db.user.findUnique({ where: { email: input.email } });
  const isValid = await verifyPassword(user?.passwordHash, input.password);
  if (!user || !isValid) {
    throw new ApiError(401, 'INVALID_CREDENTIALS', 'That email and password do not match.');
  }
  await clearRateLimit(accountKey);
  await startSession(res, user);
  res.json({ user: toDto(user) });
});

auth.post('/logout', (_req, res) => {
  endSession(res);
  res.status(204).end();
});

auth.use(authenticate);

auth.get('/me', (req, res) => {
  res.json({ user: toDto(currentUser(req)) });
});

auth.patch('/me', async (req, res) => {
  const { name } = parseInput(updateProfileSchema, req.body);
  const user = await db.user.update({ where: { id: currentUser(req).id }, data: { name } });
  res.json({ user: toDto(user) });
});

/** Changes the password and signs out every other session. */
auth.post('/password', async (req, res) => {
  const input = parseInput(changePasswordSchema, req.body);
  const { id } = currentUser(req);
  await confirmPassword(currentUser(req), input.currentPassword, 'currentPassword');

  const user = await db.user.update({
    where: { id },
    data: {
      passwordHash: await hashPassword(input.newPassword),
      tokenVersion: { increment: 1 },
    },
  });
  await startSession(res, user);
  res.status(204).end();
});

/** Invalidates every session token issued so far, including this one. */
auth.post('/logout-all', async (req, res) => {
  await db.user.update({
    where: { id: currentUser(req).id },
    data: { tokenVersion: { increment: 1 } },
  });
  endSession(res);
  res.status(204).end();
});

auth.delete('/me', async (req, res) => {
  const { password } = parseInput(deleteAccountSchema, req.body);
  const { id } = currentUser(req);
  await confirmPassword(currentUser(req), password, 'password');

  // Applications go first: they hold a restricting reference to companies.
  await db.$transaction([
    db.application.deleteMany({ where: { userId: id } }),
    db.user.delete({ where: { id } }),
  ]);
  endSession(res);
  res.status(204).end();
});
