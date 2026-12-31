import type { Request, RequestHandler } from 'express';
import { db } from '../db';
import type { User } from '../generated/prisma/client';
import { ApiError } from '../lib/errors';
import { endSession, readSession, startSession } from '../lib/session';

const users = new WeakMap<Request, User>();

/** Requires a valid session. The user is loaded on every request, so revocation is immediate. */
export const authenticate: RequestHandler = async (req, res, next) => {
  const session = await readSession(req);
  const user = session && (await db.user.findUnique({ where: { id: session.userId } }));
  if (!user || user.tokenVersion !== session.tokenVersion) {
    if (session) endSession(res);
    throw new ApiError(401, 'UNAUTHENTICATED', 'Sign in to continue.');
  }
  if (session.shouldRenew) await startSession(res, user);
  users.set(req, user);
  next();
};

export function currentUser(req: Request): User {
  const user = users.get(req);
  if (!user) throw new Error('currentUser() was called on a route without authenticate');
  return user;
}
