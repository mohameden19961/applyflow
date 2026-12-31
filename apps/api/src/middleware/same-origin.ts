import type { RequestHandler } from 'express';
import { ApiError } from '../lib/errors';

const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS']);

/**
 * CSRF protection on top of SameSite=Lax cookies: browsers attach an Origin header to
 * every state-changing request, and it must match the host being called. Clients that
 * are not browsers send no Origin and carry no ambient cookies.
 */
export const sameOrigin: RequestHandler = (req, _res, next) => {
  const { origin } = req.headers;
  if (!SAFE_METHODS.has(req.method) && origin !== undefined) {
    const host = URL.canParse(origin) ? new URL(origin).host : null;
    if (!host || host !== req.headers.host) {
      throw new ApiError(403, 'FORBIDDEN', 'This request came from another site.');
    }
  }
  next();
};
