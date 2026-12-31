import { hash, verify, type Options } from '@node-rs/argon2';

// OWASP's baseline for Argon2id: 19 MiB of memory, 2 passes, 1 lane.
const options: Options = {
  algorithm: 2, // Algorithm.Argon2id; the package's const enum cannot be used with isolatedModules
  memoryCost: 19_456,
  timeCost: 2,
  parallelism: 1,
};

export const hashPassword = (password: string) => hash(password, options);

let decoyHash: Promise<string> | undefined;

/**
 * Checks a password. Without a stored hash it still does the same amount of work,
 * so response times do not reveal which email addresses have accounts.
 */
export async function verifyPassword(storedHash: string | undefined, password: string) {
  if (storedHash === undefined) {
    decoyHash ??= hashPassword('decoy');
    await verify(await decoyHash, password);
    return false;
  }
  return verify(storedHash, password);
}
