import request, { type Test } from 'supertest';
import { beforeEach, describe, expect, it } from 'vitest';
import { app, errorOf, signUp, type Agent } from './helpers';

/** Input no form would send. It must be refused clearly, never crash a request. */
describe('hostile input', () => {
  let agent: Agent;
  beforeEach(async () => {
    agent = await signUp();
  });

  const json = (body: string, headers: Record<string, string> = {}) =>
    agent
      .post('/api/applications')
      .set({ 'Content-Type': 'application/json', ...headers })
      .send(body);

  const cases: [name: string, send: () => Test, status: number][] = [
    ['broken JSON', () => json('{"title":'), 400],
    ['a list instead of an object', () => json('[1]'), 400],
    [
      'an unknown charset',
      () => json('{}', { 'Content-Type': 'application/json; charset=x' }),
      415,
    ],
    ['an unknown encoding', () => json('{}', { 'Content-Encoding': 'x' }), 415],
    ['a false claim of compression', () => json('{}', { 'Content-Encoding': 'gzip' }), 400],
    ['a body over the size limit', () => json(`{"notes":"${'x'.repeat(300_000)}"}`), 413],
    ['a form post', () => agent.post('/api/applications').type('form').send('title=a'), 400],
    ['a badly encoded address', () => agent.get('/api/applications/%E0%A4%A'), 400],
    ['an absurd page', () => agent.get('/api/applications?page=99999999999999999999'), 400],
    ['a repeated parameter', () => agent.get('/api/applications?q=a&q=b'), 400],
  ];
  it.each(cases)('refuses %s', async (_name, send, status) => {
    const res = await send();
    expect(res.status, res.text).toBe(status);
    expect(errorOf(res).message).toBeTruthy();
  });

  // PostgreSQL cannot store NUL, and text copied from a PDF sometimes contains it.
  it('drops NUL characters from text', async () => {
    const res = await agent.post('/api/applications').send({
      title: 'Data\u0000 Engineer',
      companyName: 'Ac\u0000me',
      jobDescription: 'One\u0000Two',
    });
    expect(res.status, res.text).toBe(201);
    expect(res.body).toMatchObject({
      title: 'Data Engineer',
      company: { name: 'Acme' },
      jobDescription: 'OneTwo',
    });
    const blank = await agent
      .post('/api/applications')
      .send({ title: '\u0000', companyName: 'Acme' });
    expect(errorOf(blank).fields).toHaveProperty('title');
  });

  it('survives NUL characters in searches and credentials', async () => {
    await agent.get('/api/applications?q=%00').expect(200);
    await agent.get('/api/companies?q=%00').expect(200);
    const login = await request(app)
      .post('/api/auth/login')
      .send({ email: 'ada@example.com', password: 'a\u0000b' });
    expect(login.status).toBe(401);
  });

  it('ignores a cookie it did not issue', async () => {
    for (const cookie of ['applyflow_session=%E0%A4%A', 'applyflow_session=a.b.c', '=;;=']) {
      await request(app).get('/api/auth/me').set('Cookie', cookie).expect(401);
    }
  });
});
