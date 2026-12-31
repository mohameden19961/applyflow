/**
 * Asks for a verified certificate by name. pg 8 treats these modes as `verify-full`, but
 * pg 9 will encrypt without checking who is at the other end. A URL that chooses that
 * itself, with `uselibpqcompat=true`, stays as it is.
 */
export function withVerifiedTls(databaseUrl: string) {
  if (/[?&]uselibpqcompat=true(?=&|$)/.test(databaseUrl)) return databaseUrl;
  return databaseUrl.replace(/([?&]sslmode=)(?:prefer|require|verify-ca)(?=&|$)/g, '$1verify-full');
}
