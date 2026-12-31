import { parseCookie } from 'cookie';
import type { CookieOptions, Request, Response } from 'express';
import { jwtVerify, SignJWT } from 'jose';
import { env, isProduction } from '../env';

const MAX_AGE_SECONDS = 7 * 24 * 60 * 60;
const RENEW_AFTER_SECONDS = 24 * 60 * 60;
const ISSUER = 'applyflow';
const secret = new TextEncoder().encode(env.JWT_SECRET);

// The __Host- prefix makes browsers insist on Secure, Path=/ and no Domain, so no
// other subdomain can set this cookie.
export const SESSION_COOKIE = isProduction ? '__Host-applyflow_session' : 'applyflow_session';

const cookieOptions: CookieOptions = {
  httpOnly: true,
  secure: isProduction,
  sameSite: 'lax',
  path: '/',
};

export interface Session {
  userId: string;
  tokenVersion: number;
  /** True once the token is old enough to be replaced by a fresh one. */
  shouldRenew: boolean;
}

export async function startSession(res: Response, user: { id: string; tokenVersion: number }) {
  const token = await new SignJWT({ ver: user.tokenVersion })
    .setProtectedHeader({ alg: 'HS256' })
    .setSubject(user.id)
    .setIssuer(ISSUER)
    .setAudience(ISSUER)
    .setIssuedAt()
    .setExpirationTime(`${MAX_AGE_SECONDS}s`)
    .sign(secret);
  res.cookie(SESSION_COOKIE, token, { ...cookieOptions, maxAge: MAX_AGE_SECONDS * 1000 });
}

export function endSession(res: Response) {
  res.clearCookie(SESSION_COOKIE, cookieOptions);
}

export async function readSession(req: Request): Promise<Session | null> {
  const token = parseCookie(req.headers.cookie ?? '')[SESSION_COOKIE];
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, secret, {
      algorithms: ['HS256'],
      issuer: ISSUER,
      audience: ISSUER,
      requiredClaims: ['sub', 'iat', 'exp'],
    });
    if (!payload.sub || !payload.iat || typeof payload.ver !== 'number') return null;
    return {
      userId: payload.sub,
      tokenVersion: payload.ver,
      shouldRenew: Date.now() / 1000 - payload.iat > RENEW_AFTER_SECONDS,
    };
  } catch {
    return null; // Expired, tampered with, or signed with a previous secret.
  }
}
