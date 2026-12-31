import { db } from '../db';
import { ApiError } from './errors';

/**
 * The part of an address that identifies one visitor. An IPv6 customer is given at least
 * a /64 network, so counting full addresses would allow an endless supply of attempts.
 */
export function visitorNetwork(ip = 'unknown') {
  const [, ipv4] = /(\d+\.\d+\.\d+\.\d+)$/.exec(ip) ?? [];
  if (ipv4) return ipv4;
  if (!ip.includes(':')) return ip;
  const [head = [], tail] = ip.split('::').map((part) => part.split(':').filter(Boolean));
  const zeros = Array<string>(Math.max(0, 8 - head.length - (tail?.length ?? 0))).fill('0');
  return [...head, ...zeros, ...(tail ?? [])].slice(0, 4).join(':');
}

interface Limit {
  max: number;
  windowSeconds: number;
}

/**
 * Counts an attempt and throws a 429 once the window is full. The counter lives in
 * PostgreSQL because serverless instances share no memory, and the single upsert
 * keeps it correct when attempts arrive at the same time.
 */
export async function consumeRateLimit(key: string, { max, windowSeconds }: Limit) {
  const [row] = await db.$queryRaw<{ count: number; retryAfter: number }[]>`
    INSERT INTO rate_limits AS r (key, count, reset_at)
    VALUES (${key}, 1, now() + make_interval(secs => ${windowSeconds}))
    ON CONFLICT (key) DO UPDATE SET
      count = CASE WHEN r.reset_at <= now() THEN 1 ELSE r.count + 1 END,
      reset_at = CASE WHEN r.reset_at <= now() THEN EXCLUDED.reset_at ELSE r.reset_at END
    RETURNING count, ceil(extract(epoch FROM reset_at - now()))::int AS "retryAfter"
  `;
  if (row && row.count > max) {
    const minutes = Math.max(1, Math.ceil(row.retryAfter / 60));
    throw new ApiError(
      429,
      'RATE_LIMITED',
      `Too many attempts. Try again in ${minutes} ${minutes === 1 ? 'minute' : 'minutes'}.`,
    );
  }
}

/** Forgets a counter after success, and sweeps out expired ones along the way. */
export async function clearRateLimit(key: string) {
  await db.rateLimit.deleteMany({ where: { OR: [{ key }, { resetAt: { lt: new Date() } }] } });
}
