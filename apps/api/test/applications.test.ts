import type { ApplicationDetail, ApplicationList } from '@applyflow/shared';
import { describe, expect, it } from 'vitest';
import { db } from '../src/db';
import { addApplication, addInterview, errorOf, signUp, type Agent } from './helpers';

const today = () => new Date().toISOString().slice(0, 10);

async function list(agent: Agent, query: Record<string, string> = {}) {
  const res = await agent.get('/api/applications').query(query).expect(200);
  return res.body as ApplicationList;
}

async function update(agent: Agent, id: string, body: object) {
  const res = await agent.patch(`/api/applications/${id}`).send(body).expect(200);
  return res.body as ApplicationDetail;
}

describe('creating applications', () => {
  it('starts on the wishlist without an applied date', async () => {
    const agent = await signUp();
    const application = await addApplication(agent, { jobDescription: 'Build things.' });
    expect(application).toMatchObject({
      status: 'WISHLIST',
      appliedAt: null,
      jobDescription: 'Build things.',
      company: { name: 'Acme' },
    });
    expect(application.activities).toMatchObject([{ type: 'CREATED', toStatus: 'WISHLIST' }]);
  });

  it('fills in the applied date, but respects one that was given', async () => {
    const agent = await signUp();
    expect((await addApplication(agent, { status: 'APPLIED' })).appliedAt).toBe(today());
    const dated = await addApplication(agent, { status: 'APPLIED', appliedAt: '2026-01-15' });
    expect(dated.appliedAt).toBe('2026-01-15');
  });

  it('reuses a company whose name differs only in case or spacing', async () => {
    const agent = await signUp();
    const first = await addApplication(agent, { companyName: 'Acme Corp' });
    const second = await addApplication(agent, { companyName: ' ACME  corp ' });
    expect(second.company).toEqual(first.company);
  });

  it('rejects unsafe links and inverted salary ranges', async () => {
    const agent = await signUp();
    const res = await agent
      .post('/api/applications')
      .send({
        title: 'Engineer',
        companyName: 'Acme',
        jobUrl: 'javascript:alert(1)',
        salaryMin: 2,
        salaryMax: 1,
      })
      .expect(400);
    expect(errorOf(res).fields).toHaveProperty('jobUrl');
  });
});

describe('updating applications', () => {
  it('changes only what was sent and records which fields changed', async () => {
    const agent = await signUp();
    const { id } = await addApplication(agent, { location: 'Berlin', salaryMin: 50_000 });
    const updated = await update(agent, id, { title: 'Staff Engineer', location: 'Berlin' });
    expect(updated).toMatchObject({
      title: 'Staff Engineer',
      location: 'Berlin',
      salaryMin: 50_000,
    });
    expect(updated.activities[0]).toMatchObject({ type: 'UPDATED', changedFields: ['title'] });
  });

  it('records nothing when nothing changed', async () => {
    const agent = await signUp();
    const { id } = await addApplication(agent, { appliedAt: '2026-01-15', status: 'APPLIED' });
    const updated = await update(agent, id, {
      title: 'Frontend Engineer',
      companyName: 'acme',
      status: 'APPLIED',
      appliedAt: '2026-01-15',
    });
    expect(updated.activities).toHaveLength(1);
  });

  it('keeps a history of status changes', async () => {
    const agent = await signUp();
    const { id } = await addApplication(agent);
    const applied = await update(agent, id, { status: 'APPLIED' });
    expect(applied.appliedAt).toBe(today());
    const rejected = await update(agent, id, { status: 'REJECTED' });
    expect(rejected.activities.map((a) => [a.type, a.fromStatus, a.toStatus])).toEqual([
      ['STATUS_CHANGED', 'APPLIED', 'REJECTED'],
      ['STATUS_CHANGED', 'WISHLIST', 'APPLIED'],
      ['CREATED', null, 'WISHLIST'],
    ]);
  });

  it("takes the applied date from the browser, whose day may differ from the server's", async () => {
    const agent = await signUp();
    const { id } = await addApplication(agent);
    const body = { status: 'APPLIED', appliedAt: '2026-01-15' };
    const updated = await update(agent, id, body);
    expect(updated.appliedAt).toBe('2026-01-15');
    expect(updated.activities.map((a) => a.type)).toEqual(['STATUS_CHANGED', 'CREATED']);
  });

  it('checks a partial salary change against the stored range', async () => {
    const agent = await signUp();
    const { id } = await addApplication(agent, { salaryMin: 50_000, salaryMax: 70_000 });
    const res = await agent
      .patch(`/api/applications/${id}`)
      .send({ salaryMin: 90_000 })
      .expect(400);
    expect(errorOf(res).fields).toHaveProperty('salaryMax');
    await update(agent, id, { salaryMin: 90_000, salaryMax: null });
  });

  it('adds notes to the history', async () => {
    const agent = await signUp();
    const { id } = await addApplication(agent);
    await agent.post(`/api/applications/${id}/notes`).send({ body: 'Called Sam.' }).expect(201);
    await agent.post(`/api/applications/${id}/notes`).send({ body: '   ' }).expect(400);
    const res = await agent.get(`/api/applications/${id}`).expect(200);
    expect((res.body as ApplicationDetail).activities[0]).toMatchObject({
      type: 'NOTE',
      note: 'Called Sam.',
    });
  });

  it('deletes an application with its interviews, and keeps the company', async () => {
    const agent = await signUp();
    const { id } = await addApplication(agent);
    await addInterview(agent, id);
    await agent.delete(`/api/applications/${id}`).expect(204);
    await agent.get(`/api/applications/${id}`).expect(404);
    await agent.delete(`/api/applications/${id}`).expect(404);
    expect(await db.interview.count()).toBe(0);
    expect(await db.company.count()).toBe(1);
  });
});

describe('listing applications', () => {
  async function seed() {
    const agent = await signUp();
    await addApplication(agent, {
      title: 'React Engineer',
      companyName: 'Acme',
      status: 'APPLIED',
      appliedAt: '2026-02-01',
    });
    await addApplication(agent, {
      title: 'Data Engineer',
      companyName: 'Globex',
      status: 'INTERVIEW',
      workMode: 'HYBRID',
      appliedAt: '2026-01-01',
    });
    await addApplication(agent, {
      title: 'Designer',
      companyName: 'Initech',
      source: '100% remote',
    });
    return agent;
  }
  const titles = (result: ApplicationList) => result.items.map((item) => item.title);

  it('filters by status and work mode while counting every status', async () => {
    const agent = await seed();
    const result = await list(agent, { status: 'APPLIED,INTERVIEW' });
    expect(result.total).toBe(2);
    expect(result.statusCounts).toEqual({
      WISHLIST: 1,
      APPLIED: 1,
      INTERVIEW: 1,
      OFFER: 0,
      REJECTED: 0,
    });
    expect(titles(await list(agent, { workMode: 'HYBRID' }))).toEqual(['Data Engineer']);
  });

  it('matches every search word across fields, and treats % and _ literally', async () => {
    const agent = await seed();
    expect(titles(await list(agent, { q: 'globex engineer' }))).toEqual(['Data Engineer']);
    expect(titles(await list(agent, { q: '100%' }))).toEqual(['Designer']);
    expect((await list(agent, { q: '_' })).total).toBe(0);
    expect((await list(agent, { q: '%' })).total).toBe(1);
    expect((await list(agent, { q: '\\' })).total).toBe(0);
  });

  it('sorts, with undated applications last', async () => {
    const agent = await seed();
    const byDate = (order: string) => list(agent, { sort: 'appliedAt', order }).then(titles);
    expect(await byDate('asc')).toEqual(['Data Engineer', 'React Engineer', 'Designer']);
    expect(await byDate('desc')).toEqual(['React Engineer', 'Data Engineer', 'Designer']);
    expect(titles(await list(agent, { sort: 'company', order: 'asc' }))).toEqual([
      'React Engineer',
      'Data Engineer',
      'Designer',
    ]);
  });

  it('pages through every row exactly once', async () => {
    const agent = await seed();
    const pages = await Promise.all(
      ['1', '2', '3'].map((page) => list(agent, { page, pageSize: '1' })),
    );
    expect(new Set(pages.flatMap(titles)).size).toBe(3);
    expect(pages[0]?.total).toBe(3);
  });

  it('rejects unknown filters', async () => {
    const agent = await signUp();
    await agent.get('/api/applications').query({ status: 'HIRED' }).expect(400);
  });
});

describe('data isolation', () => {
  it("never exposes or changes another user's data", async () => {
    const owner = await signUp('owner@example.com');
    const application = await addApplication(owner, { status: 'APPLIED' });
    const interview = await addInterview(owner, application.id);

    const intruder = await signUp('intruder@example.com');
    const paths = {
      application: `/api/applications/${application.id}`,
      company: `/api/companies/${application.company.id}`,
      interview: `/api/interviews/${interview.id}`,
    };
    await intruder.get(paths.application).expect(404);
    await intruder.patch(paths.application).send({ title: 'Mine' }).expect(404);
    await intruder.delete(paths.application).expect(404);
    await intruder.post(`${paths.application}/notes`).send({ body: 'Hi' }).expect(404);
    await intruder.get(paths.company).expect(404);
    await intruder.patch(paths.company).send({ name: 'Mine' }).expect(404);
    await intruder.delete(paths.company).expect(404);
    await intruder.patch(paths.interview).send({ notes: 'Hi' }).expect(404);
    await intruder.delete(paths.interview).expect(404);
    await intruder
      .post('/api/interviews')
      .send({
        applicationId: application.id,
        type: 'FINAL',
        scheduledAt: new Date().toISOString(),
        durationMinutes: 30,
      })
      .expect(404);

    expect((await list(intruder)).total).toBe(0);
    expect((await intruder.get('/api/interviews')).body).toEqual({ items: [] });
    expect((await intruder.get('/api/companies')).body).toEqual({ items: [] });
    expect((await intruder.get('/api/stats')).body).toMatchObject({ total: 0, recentActivity: [] });

    const unchanged = await owner.get(paths.application).expect(200);
    expect(unchanged.body).toEqual({
      ...application,
      updatedAt: expect.any(String) as string,
      interviews: expect.any(Array) as unknown[],
      activities: expect.any(Array) as unknown[],
    });
  });

  it('lets two users track the same company separately', async () => {
    const a = await addApplication(await signUp('a@example.com'));
    const b = await addApplication(await signUp('b@example.com'));
    expect(a.company.name).toBe(b.company.name);
    expect(a.company.id).not.toBe(b.company.id);
  });

  it('treats malformed ids as missing', async () => {
    const agent = await signUp();
    await agent.get('/api/applications/not-an-id').expect(404);
  });
});
