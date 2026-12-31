import { describe, expect, it } from 'vitest';
import {
  applicationQuerySchema,
  createApplicationSchema,
  createInterviewSchema,
  loginSchema,
  normalizeCompanyName,
  registerSchema,
  updateApplicationSchema,
} from '../src';

const application = { title: 'Frontend Engineer', companyName: 'Acme' };

describe('registerSchema', () => {
  it('normalizes the email address', () => {
    const result = registerSchema.parse({
      name: ' Ada ',
      email: '  Ada@Example.COM ',
      password: 'correct horse battery',
    });
    expect(result.email).toBe('ada@example.com');
    expect(result.name).toBe('Ada');
  });

  it('rejects short passwords and never trims them', () => {
    expect(
      registerSchema.safeParse({ name: 'A', email: 'a@b.co', password: 'short' }).success,
    ).toBe(false);
    const spaced = '  spaces count  ';
    expect(loginSchema.parse({ email: 'a@b.co', password: spaced }).password).toBe(spaced);
  });
});

describe('createApplicationSchema', () => {
  it('turns blank optional fields into null', () => {
    const result = createApplicationSchema.parse({ ...application, location: '  ', jobUrl: '' });
    expect(result.location).toBeNull();
    expect(result.jobUrl).toBeNull();
  });

  it.each(['javascript:alert(1)', 'data:text/html,hi', 'ftp://example.com', 'example.com'])(
    'rejects the link %s',
    (jobUrl) => {
      expect(createApplicationSchema.safeParse({ ...application, jobUrl }).success).toBe(false);
    },
  );

  it('accepts https links', () => {
    const jobUrl = 'https://jobs.example.com/roles/42?ref=a';
    expect(createApplicationSchema.parse({ ...application, jobUrl }).jobUrl).toBe(jobUrl);
  });

  it('rejects an inverted salary range on the maximum field', () => {
    const result = createApplicationSchema.safeParse({
      ...application,
      salaryMin: 90_000,
      salaryMax: 60_000,
    });
    expect(result.error?.issues[0]?.path).toEqual(['salaryMax']);
  });

  it('rejects impossible calendar dates', () => {
    expect(
      createApplicationSchema.safeParse({ ...application, appliedAt: '2026-02-30' }).success,
    ).toBe(false);
  });
});

describe('updateApplicationSchema', () => {
  it('does not invent values for fields that were left out', () => {
    expect(updateApplicationSchema.parse({ title: 'New title' })).toEqual({ title: 'New title' });
  });
});

describe('applicationQuerySchema', () => {
  it('parses comma-separated lists and applies paging defaults', () => {
    expect(applicationQuerySchema.parse({ status: 'APPLIED, OFFER', page: '2' })).toMatchObject({
      status: ['APPLIED', 'OFFER'],
      page: 2,
      pageSize: 25,
      sort: 'updatedAt',
      order: 'desc',
    });
  });

  it('rejects unknown statuses and oversized pages', () => {
    expect(applicationQuerySchema.safeParse({ status: 'HIRED' }).success).toBe(false);
    expect(applicationQuerySchema.safeParse({ pageSize: '5000' }).success).toBe(false);
  });
});

describe('createInterviewSchema', () => {
  const interview = {
    applicationId: '0197f1c2-7d3e-7b6a-9c55-0a3f5d1e2b4c',
    type: 'TECHNICAL',
    durationMinutes: 45,
  };

  it('requires a time zone offset', () => {
    const parse = (scheduledAt: string) =>
      createInterviewSchema.safeParse({ ...interview, scheduledAt }).success;
    expect(parse('2026-03-01T10:00:00Z')).toBe(true);
    expect(parse('2026-03-01T10:00:00+02:00')).toBe(true);
    expect(parse('2026-03-01T10:00:00')).toBe(false);
  });
});

describe('normalizeCompanyName', () => {
  it('ignores case and repeated spaces', () => {
    expect(normalizeCompanyName('  Acme   Corp ')).toBe(normalizeCompanyName('acme corp'));
  });
});
