import { z } from 'zod';

/**
 * Trimmed text. NUL characters are dropped: PostgreSQL cannot store them, and text
 * copied from a PDF sometimes has them.
 */
export const text = (error?: string) =>
  z
    .string(error === undefined ? undefined : { error })
    .overwrite((value) => value.replaceAll('\u0000', ''))
    .trim();

/** Text that must not be blank. */
export const requiredText = (label: string, max: number) =>
  text(`Enter ${label}.`)
    .min(1, `Enter ${label}.`)
    .max(max, `Keep this under ${max.toLocaleString('en-US')} characters.`);

/** Text where a blank value clears the field. */
export const optionalText = (max: number) =>
  text()
    .max(max, `Keep this under ${max.toLocaleString('en-US')} characters.`)
    .transform((value) => (value === '' ? null : value))
    .nullish();

/** Restricting the protocol keeps `javascript:` links out of the database. */
export const optionalUrl = z
  .union([
    text()
      .length(0)
      .transform(() => null),
    z.url({
      protocol: /^https?$/,
      hostname: z.regexes.domain,
      normalize: true,
      error: 'Enter a full link, starting with https://.',
    }),
  ])
  .nullish();

/** A calendar date without a time zone, as YYYY-MM-DD. */
export const calendarDate = z.iso.date('Enter a valid date.');
