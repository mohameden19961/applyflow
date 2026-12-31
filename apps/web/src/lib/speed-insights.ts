/** Keeps which kind of page was measured, but not which record or what was searched for. */
export function withoutDetails<T extends { url: string }>(measurement: T): T {
  const { origin, pathname } = new URL(measurement.url);
  const page = pathname.replace(/^\/(applications|companies)\/[^/]+/, '/$1/[id]');
  return { ...measurement, url: origin + page };
}
