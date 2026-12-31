import { z } from 'zod';
import { invalidFields, notFound } from './errors';

/** Parses untrusted input, or throws a 400 with one message per field. */
export function parseInput<T extends z.ZodType>(schema: T, input: unknown): z.output<T> {
  const result = schema.safeParse(input ?? {});
  if (result.success) return result.data;

  const fields: Record<string, string> = {};
  for (const issue of result.error.issues) {
    fields[issue.path.join('.') || 'body'] ??= issue.message;
  }
  throw invalidFields(fields);
}

const uuid = z.uuid();

/** A malformed id cannot exist, so it is reported the same way as an unknown one. */
export function parseId(value: unknown, thing: string): string {
  const result = uuid.safeParse(value);
  if (!result.success) throw notFound(thing);
  return result.data;
}
