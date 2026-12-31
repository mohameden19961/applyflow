import { z } from 'zod';

/** Trimmed text that must not be blank. */
export const requiredText = (label: string, max: number) =>
  z
    .string({ error: `Enter ${label}.` })
    .trim()
    .min(1, `Enter ${label}.`)
    .max(max, `Keep this under ${max.toLocaleString('en-US')} characters.`);

/** Trimmed text where a blank value clears the field. */
export const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max, `Keep this under ${max.toLocaleString('en-US')} characters.`)
    .transform((value) => (value === '' ? null : value))
    .nullish();

/** Restricting the protocol keeps `javascript:` links out of the database. */
export const optionalUrl = z
  .union([
    z
      .string()
      .trim()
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
