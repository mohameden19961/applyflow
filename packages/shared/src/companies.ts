import { z } from 'zod';
import type { ApplicationSummary } from './applications';
import { optionalText, optionalUrl, requiredText } from './fields';

export const createCompanySchema = z.object({
  name: requiredText('a company name', 120),
  website: optionalUrl,
  industry: optionalText(80),
  location: optionalText(120),
  notes: optionalText(10_000),
});
export type CreateCompanyInput = z.infer<typeof createCompanySchema>;

export const updateCompanySchema = createCompanySchema.partial();
export type UpdateCompanyInput = z.infer<typeof updateCompanySchema>;

export const companyQuerySchema = z.object({ q: z.string().trim().max(200).optional() });

export interface Company {
  id: string;
  name: string;
  website: string | null;
  industry: string | null;
  location: string | null;
  notes: string | null;
  applicationCount: number;
  createdAt: string;
  updatedAt: string;
}

export interface CompanyDetail extends Company {
  applications: ApplicationSummary[];
}

/** Two names that differ only in case or spacing refer to the same company. */
export const normalizeCompanyName = (name: string) =>
  name.trim().replace(/\s+/g, ' ').toLocaleLowerCase('en-US');
