import type {
  ApiErrorBody,
  ApplicationDetail,
  CreateApplicationInput,
  InterviewWithApplication,
} from '@applyflow/shared';
import request from 'supertest';
import { expect } from 'vitest';
import { createApp } from '../src/app';

export const app = createApp();
export const PASSWORD = 'correct horse battery';

/** A signed-in client that keeps its own cookies. */
export async function signUp(email = 'ada@example.com') {
  const agent = request.agent(app);
  await agent
    .post('/api/auth/register')
    .send({ name: 'Ada Lovelace', email, password: PASSWORD })
    .expect(201);
  return agent;
}
export type Agent = Awaited<ReturnType<typeof signUp>>;

export async function addApplication(agent: Agent, input: Partial<CreateApplicationInput> = {}) {
  const res = await agent
    .post('/api/applications')
    .send({ title: 'Frontend Engineer', companyName: 'Acme', ...input });
  expect(res.status, res.text).toBe(201);
  return res.body as ApplicationDetail;
}

export async function addInterview(agent: Agent, applicationId: string, input: object = {}) {
  const res = await agent.post('/api/interviews').send({
    applicationId,
    type: 'TECHNICAL',
    scheduledAt: hoursFromNow(48),
    durationMinutes: 60,
    ...input,
  });
  expect(res.status, res.text).toBe(201);
  return res.body as InterviewWithApplication;
}

export const hoursFromNow = (hours: number) =>
  new Date(Date.now() + hours * 60 * 60 * 1000).toISOString();

export const errorOf = (res: { body: unknown }) => (res.body as ApiErrorBody).error;
