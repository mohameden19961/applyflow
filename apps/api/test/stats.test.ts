import type { DashboardStats } from '@applyflow/shared';
import { describe, expect, it } from 'vitest';
import { db } from '../src/db';
import { countByWeek, summarizeFunnel } from '../src/domain/stats';
import { toDate } from '../src/lib/dates';
import { addApplication, addInterview, hoursFromNow, signUp, type Agent } from './helpers';

async function getStats(agent: Agent, query = {}) {
  return (await agent.get('/api/stats').query(query).expect(200)).body as DashboardStats;
}
const move = (agent: Agent, id: string, status: string) =>
  agent.patch(`/api/applications/${id}`).send({ status }).expect(200);

describe('summarizeFunnel', () => {
  it('counts rejected applications by the stage they reached', () => {
    const base = { source: null, count: 1 };
    const result = summarizeFunnel([
      { ...base, status: 'WISHLIST', rejectedFrom: null },
      { ...base, status: 'APPLIED', rejectedFrom: null, count: 3 },
      { ...base, status: 'REJECTED', rejectedFrom: 'INTERVIEW' },
      { ...base, status: 'REJECTED', rejectedFrom: 'OFFER' },
      { ...base, status: 'REJECTED', rejectedFrom: 'WISHLIST' },
    ]);
    expect(result).toMatchObject({ total: 7, submitted: 5, reachedInterview: 2, reachedOffer: 1 });
  });

  it('merges sources that differ only in case', () => {
    const { sources } = summarizeFunnel([
      { status: 'APPLIED', rejectedFrom: null, source: 'LinkedIn', count: 2 },
      { status: 'INTERVIEW', rejectedFrom: null, source: 'linkedin', count: 1 },
    ]);
    expect(sources).toEqual([{ source: 'LinkedIn', submitted: 3, reachedInterview: 1 }]);
  });
});

describe('countByWeek', () => {
  it('starts weeks on Monday and includes empty weeks', () => {
    const weeks = countByWeek(
      [
        { date: toDate('2026-03-01'), count: 1 }, // Sunday
        { date: toDate('2026-03-02'), count: 2 }, // Monday
        { date: toDate('2025-01-01'), count: 9 }, // outside the window
      ],
      toDate('2026-03-04'),
    );
    expect(weeks).toHaveLength(12);
    expect(weeks.at(-1)).toEqual({ weekStart: '2026-03-02', count: 2 });
    expect(weeks.at(-2)).toEqual({ weekStart: '2026-02-23', count: 1 });
    expect(weeks[0]?.count).toBe(0);
  });
});

describe('GET /api/stats', () => {
  it('is all zeros for a new account', async () => {
    expect(await getStats(await signUp())).toMatchObject({
      total: 0,
      submitted: 0,
      sources: [],
      upcomingInterviews: [],
      followUps: [],
    });
  });

  it('corrects itself when a status was set by mistake', async () => {
    const agent = await signUp();
    const { id } = await addApplication(agent, { status: 'APPLIED' });
    await move(agent, id, 'OFFER');
    expect(await getStats(agent)).toMatchObject({ reachedOffer: 1 });
    await move(agent, id, 'APPLIED');
    expect(await getStats(agent)).toMatchObject({ reachedInterview: 0, reachedOffer: 0 });
  });

  it('combines the pipeline, weekly totals, interviews and activity', async () => {
    const agent = await signUp();
    const first = await addApplication(agent, {
      status: 'APPLIED',
      appliedAt: '2026-03-02',
      source: 'Referral',
    });
    await addApplication(agent, { status: 'APPLIED', appliedAt: '2026-02-27' });
    await addApplication(agent);
    await addInterview(agent, first.id, { advanceStatus: true });
    await addInterview(agent, first.id, { scheduledAt: hoursFromNow(-30) });
    await move(agent, first.id, 'REJECTED');

    const stats = await getStats(agent, { today: '2026-03-04' });
    expect(stats).toMatchObject({ total: 3, submitted: 2, reachedInterview: 1, reachedOffer: 0 });
    expect(stats.byStatus).toMatchObject({ WISHLIST: 1, APPLIED: 1, REJECTED: 1 });
    expect(stats.weekly.slice(-2).map((week) => week.count)).toEqual([1, 1]);
    expect(stats.sources).toContainEqual({ source: 'Referral', submitted: 1, reachedInterview: 1 });
    expect(stats.upcomingInterviews).toHaveLength(1);
    expect(stats.recentActivity[0]).toMatchObject({
      toStatus: 'REJECTED',
      application: { id: first.id },
    });
  });

  it('suggests following up on applications that went quiet', async () => {
    const agent = await signUp();
    const quiet = await addApplication(agent, { status: 'APPLIED' });
    await addApplication(agent, { status: 'APPLIED' });
    await db.$executeRaw`
      UPDATE applications SET updated_at = now() - interval '20 days' WHERE id = ${quiet.id}::uuid
    `;
    expect((await getStats(agent)).followUps.map((item) => item.id)).toEqual([quiet.id]);

    // Writing a note counts as following up.
    await agent.post(`/api/applications/${quiet.id}/notes`).send({ body: 'Emailed' }).expect(201);
    expect((await getStats(agent)).followUps).toEqual([]);
  });
});
