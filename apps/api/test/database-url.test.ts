import { expect, test } from 'vitest';
import { withVerifiedTls } from '../src/lib/database-url';

const base = 'postgresql://user:p%40ss@db.example.com/app';

test.each(['prefer', 'require', 'verify-ca', 'verify-full'])(
  'verifies the certificate with sslmode=%s',
  (mode) => {
    expect(withVerifiedTls(`${base}?sslmode=${mode}&channel_binding=require`)).toBe(
      `${base}?sslmode=verify-full&channel_binding=require`,
    );
    expect(withVerifiedTls(`${base}?connect_timeout=5&sslmode=${mode}`)).toBe(
      `${base}?connect_timeout=5&sslmode=verify-full`,
    );
  },
);

test.each([
  ['no TLS setting', base],
  ['TLS turned off', `${base}?sslmode=disable`],
  ['an explicit choice of libpq rules', `${base}?sslmode=require&uselibpqcompat=true`],
])('leaves a URL with %s alone', (_, url) => {
  expect(withVerifiedTls(url)).toBe(url);
});
