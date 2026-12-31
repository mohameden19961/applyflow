import type { ApplicationDetail, InterviewWithApplication } from '@applyflow/shared';
import { describe, expect, it } from 'vitest';
import { addApplication, addInterview, hoursFromNow, signUp, type Agent } from './helpers';

async function idsIn(agent: Agent, scope: 'upcoming' | 'past') {
  const res = await agent.get('/api/interviews').query({ scope }).expect(200);
  return (res.body as { items: InterviewWithApplication[] }).items.map((item) => item.id);
}

async function getApplication(agent: Agent, id: string) {
  return (await agent.get(`/api/applications/${id}`).expect(200)).body as ApplicationDetail;
}

describe('scheduling', () => {
  it('stores the exact instant and moves the application forward when asked', async () => {
    const agent = await signUp();
    const { id } = await addApplication(agent, { status: 'APPLIED' });
    const interview = await addInterview(agent, id, {
      scheduledAt: '2030-03-01T10:00:00+02:00',
      advanceStatus: true,
    });
    expect(interview.scheduledAt).toBe('2030-03-01T08:00:00.000Z');

    const application = await getApplication(agent, id);
    expect(application.status).toBe('INTERVIEW');
    expect(application.activities.map((activity) => activity.type)).toEqual([
      'STATUS_CHANGED',
      'INTERVIEW_SCHEDULED',
      'CREATED',
    ]);
  });

  it('never moves an application backwards', async () => {
    const agent = await signUp();
    const { id } = await addApplication(agent, { status: 'OFFER' });
    await addInterview(agent, id, { advanceStatus: true });
    expect((await getApplication(agent, id)).status).toBe('OFFER');
  });

  it('rejects times without an offset and unreasonable durations', async () => {
    const agent = await signUp();
    const { id: applicationId } = await addApplication(agent);
    const base = {
      applicationId,
      type: 'FINAL',
      scheduledAt: hoursFromNow(1),
      durationMinutes: 30,
    };
    const post = (body: object) => agent.post('/api/interviews').send({ ...base, ...body });
    await post({ scheduledAt: '2030-03-01T10:00:00' }).expect(400);
    await post({ durationMinutes: 0 }).expect(400);
    await post({ applicationId: 'nope' }).expect(400);
  });
});

describe('listing', () => {
  it('separates upcoming interviews from past, completed and cancelled ones', async () => {
    const agent = await signUp();
    const { id } = await addApplication(agent);
    const later = await addInterview(agent, id, { scheduledAt: hoursFromNow(72) });
    const soon = await addInterview(agent, id, { scheduledAt: hoursFromNow(2) });
    const justStarted = await addInterview(agent, id, { scheduledAt: hoursFromNow(-0.25) });
    const yesterday = await addInterview(agent, id, { scheduledAt: hoursFromNow(-24) });
    const cancelled = await addInterview(agent, id, { scheduledAt: hoursFromNow(5) });
    await agent.patch(`/api/interviews/${cancelled.id}`).send({ status: 'CANCELLED' }).expect(200);

    expect(await idsIn(agent, 'upcoming')).toEqual([justStarted.id, soon.id, later.id]);
    expect(await idsIn(agent, 'past')).toEqual([cancelled.id, yesterday.id]);
  });
});

describe('changes', () => {
  it('records rescheduling, completion and removal in the application history', async () => {
    const agent = await signUp();
    const { id } = await addApplication(agent);
    const interview = await addInterview(agent, id);
    const path = `/api/interviews/${interview.id}`;

    await agent
      .patch(path)
      .send({ scheduledAt: hoursFromNow(96) })
      .expect(200);
    const done = await agent.patch(path).send({ status: 'COMPLETED', notes: 'Went well' });
    expect(done.body).toMatchObject({ status: 'COMPLETED', notes: 'Went well', type: 'TECHNICAL' });
    await agent.delete(path).expect(204);
    await agent.delete(path).expect(404);

    const { activities, interviews } = await getApplication(agent, id);
    expect(interviews).toEqual([]);
    expect(activities.map((activity) => activity.type)).toEqual([
      'INTERVIEW_REMOVED',
      'INTERVIEW_COMPLETED',
      'INTERVIEW_UPDATED',
      'INTERVIEW_SCHEDULED',
      'CREATED',
    ]);
  });
});
