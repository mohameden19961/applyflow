import type { Company, CompanyDetail } from '@applyflow/shared';
import { describe, expect, it } from 'vitest';
import { addApplication, errorOf, signUp } from './helpers';

describe('companies', () => {
  it('creates, edits and lists companies with their application counts', async () => {
    const agent = await signUp();
    const created = await agent
      .post('/api/companies')
      .send({ name: 'Globex', website: 'https://globex.example.com', industry: 'Energy' })
      .expect(201);
    const { id } = created.body as Company;
    await addApplication(agent, { companyName: 'globex' });

    const updated = await agent.patch(`/api/companies/${id}`).send({ website: '' }).expect(200);
    expect(updated.body).toMatchObject({
      name: 'Globex',
      website: null,
      industry: 'Energy',
      applicationCount: 1,
    });

    const detail = await agent.get(`/api/companies/${id}`).expect(200);
    expect((detail.body as CompanyDetail).applications).toHaveLength(1);

    const search = (q: string) => agent.get('/api/companies').query({ q }).expect(200);
    expect((await search('GLOB')).body).toMatchObject({ items: [{ id }] });
    expect((await search('%')).body).toEqual({ items: [] });
  });

  it('refuses duplicate names when creating and renaming', async () => {
    const agent = await signUp();
    await agent.post('/api/companies').send({ name: 'Acme' }).expect(201);
    const other = await agent.post('/api/companies').send({ name: 'Globex' }).expect(201);
    const duplicate = await agent.post('/api/companies').send({ name: ' acme ' }).expect(409);
    expect(errorOf(duplicate).fields).toHaveProperty('name');
    await agent
      .patch(`/api/companies/${(other.body as Company).id}`)
      .send({ name: 'ACME' })
      .expect(409);
  });

  it('only deletes companies without applications', async () => {
    const agent = await signUp();
    const application = await addApplication(agent);
    const path = `/api/companies/${application.company.id}`;
    const blocked = await agent.delete(path).expect(409);
    expect(errorOf(blocked).message).toContain('1 application');
    await agent.delete(`/api/applications/${application.id}`).expect(204);
    await agent.delete(path).expect(204);
  });
});
