import { SignJWT } from 'jose';
import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { db } from '../src/db';
import { env } from '../src/env';
import { SESSION_COOKIE } from '../src/lib/session';
import { addApplication, addInterview, app, errorOf, PASSWORD, signUp } from './helpers';

const credentials = { email: 'ada@example.com', password: PASSWORD };
const login = (body: object = credentials) => request(app).post('/api/auth/login').send(body);

describe('registration', () => {
  it('signs the user in with an HTTP-only cookie and stores an Argon2id hash', async () => {
    const res = await request(app)
      .post('/api/auth/register')
      .send({ name: 'Ada', email: 'Ada@Example.com', password: PASSWORD })
      .expect(201);

    const cookie = res.get('Set-Cookie')?.[0] ?? '';
    expect(cookie).toMatch(/HttpOnly/);
    expect(cookie).toMatch(/SameSite=Lax/);
    expect(res.body).toEqual({
      user: {
        id: expect.any(String) as string,
        name: 'Ada',
        email: 'ada@example.com',
        createdAt: expect.any(String) as string,
      },
    });

    const user = await db.user.findUniqueOrThrow({ where: { email: 'ada@example.com' } });
    expect(user.passwordHash).toMatch(/^\$argon2id\$v=19\$m=19456,t=2,p=1\$/);
  });

  it('refuses a second account for the same address, whatever its case', async () => {
    await signUp('ada@example.com');
    const res = await request(app)
      .post('/api/auth/register')
      .send({ name: 'Imposter', email: 'ADA@example.com', password: PASSWORD })
      .expect(409);
    expect(errorOf(res).fields).toHaveProperty('email');
  });

  it('reports every invalid field at once', async () => {
    const res = await request(app)
      .post('/api/auth/register')
      .send({ name: '', email: 'nope', password: 'short' })
      .expect(400);
    expect(Object.keys(errorOf(res).fields ?? {}).sort()).toEqual(['email', 'name', 'password']);
  });
});

describe('login', () => {
  it('accepts the right password', async () => {
    await signUp();
    const agent = request.agent(app);
    await agent.post('/api/auth/login').send(credentials).expect(200);
    const res = await agent.get('/api/auth/me').expect(200);
    expect(res.body).toMatchObject({ user: { email: credentials.email } });
  });

  it('answers a wrong password and an unknown address identically', async () => {
    await signUp();
    const wrongPassword = await login({ ...credentials, password: 'not the password' });
    const unknownEmail = await login({ ...credentials, email: 'nobody@example.com' });
    expect(wrongPassword.status).toBe(401);
    expect(unknownEmail.status).toBe(401);
    expect(unknownEmail.body).toEqual(wrongPassword.body);
  });

  it('blocks an account after ten failed attempts, even with the right password', async () => {
    await signUp();
    for (let i = 0; i < 10; i++) await login({ ...credentials, password: 'wrong' }).expect(401);
    const res = await login().expect(429);
    expect(errorOf(res).code).toBe('RATE_LIMITED');
  });

  it('counts simultaneous attempts correctly', async () => {
    await signUp();
    const results = await Promise.all(
      Array.from({ length: 15 }, () => login({ ...credentials, password: 'wrong' })),
    );
    expect(results.filter((res) => res.status === 401)).toHaveLength(10);
    expect(results.filter((res) => res.status === 429)).toHaveLength(5);
  });

  it('starts counting again after a successful login', async () => {
    await signUp();
    for (let i = 0; i < 9; i++) await login({ ...credentials, password: 'wrong' }).expect(401);
    await login().expect(200);
    await login({ ...credentials, password: 'wrong' }).expect(401);
  });
});

describe('session tokens', () => {
  const me = (token: string) =>
    request(app).get('/api/auth/me').set('Cookie', `${SESSION_COOKIE}=${token}`);
  const sign = (expires = '1h') =>
    new SignJWT({ ver: 0 })
      .setProtectedHeader({ alg: 'HS256' })
      .setIssuer('applyflow')
      .setAudience('applyflow')
      .setIssuedAt()
      .setExpirationTime(expires);

  async function tokenFor(secret: string, expires?: string) {
    const user = await db.user.findFirstOrThrow();
    return sign(expires).setSubject(user.id).sign(new TextEncoder().encode(secret));
  }

  it('accepts a valid token, and rejects forged, expired and unsigned ones', async () => {
    await signUp();
    const valid = await tokenFor(env.JWT_SECRET);
    await me(valid).expect(200);
    await me(await tokenFor('x'.repeat(40))).expect(401);
    await me(await tokenFor(env.JWT_SECRET, '-1s')).expect(401);

    const noneHeader = Buffer.from('{"alg":"none"}').toString('base64url');
    await me(`${noneHeader}.${valid.split('.')[1]}.`).expect(401);
    await me('garbage').expect(401);
  });

  it('replaces a token that is more than a day old', async () => {
    await signUp();
    const user = await db.user.findFirstOrThrow();
    const old = await new SignJWT({ ver: 0 })
      .setProtectedHeader({ alg: 'HS256' })
      .setSubject(user.id)
      .setIssuer('applyflow')
      .setAudience('applyflow')
      .setIssuedAt(Math.floor(Date.now() / 1000) - 2 * 24 * 60 * 60)
      .setExpirationTime('1h')
      .sign(new TextEncoder().encode(env.JWT_SECRET));
    const res = await me(old).expect(200);
    expect(res.get('Set-Cookie')?.[0]).toContain(`${SESSION_COOKIE}=`);
  });

  it('clears the cookie on logout', async () => {
    const agent = await signUp();
    await agent.post('/api/auth/logout').expect(204);
    await agent.get('/api/auth/me').expect(401);
  });

  it('signs out every device on request', async () => {
    const laptop = await signUp();
    const phone = request.agent(app);
    await phone.post('/api/auth/login').send(credentials).expect(200);
    await laptop.post('/api/auth/logout-all').expect(204);
    await laptop.get('/api/auth/me').expect(401);
    await phone.get('/api/auth/me').expect(401);
  });
});

describe('account changes', () => {
  it('changes the password, keeps this session and ends the others', async () => {
    const laptop = await signUp();
    const phone = request.agent(app);
    await phone.post('/api/auth/login').send(credentials).expect(200);

    const newPassword = 'a brand new passphrase';
    await laptop
      .post('/api/auth/password')
      .send({ currentPassword: PASSWORD, newPassword })
      .expect(204);

    await laptop.get('/api/auth/me').expect(200);
    await phone.get('/api/auth/me').expect(401);
    await login().expect(401);
    await login({ ...credentials, password: newPassword }).expect(200);
  });

  it('requires the current password', async () => {
    const agent = await signUp();
    const res = await agent
      .post('/api/auth/password')
      .send({ currentPassword: 'wrong', newPassword: 'a brand new passphrase' })
      .expect(400);
    expect(errorOf(res).fields).toHaveProperty('currentPassword');
    await agent.delete('/api/auth/me').send({ password: 'wrong' }).expect(400);
    await agent.get('/api/auth/me').expect(200);
  });

  it('deletes the account together with all of its data', async () => {
    const agent = await signUp();
    const application = await addApplication(agent);
    await addInterview(agent, application.id);
    await agent.delete('/api/auth/me').send({ password: PASSWORD }).expect(204);

    await agent.get('/api/auth/me').expect(401);
    const counts = await Promise.all([
      db.user.count(),
      db.company.count(),
      db.application.count(),
      db.interview.count(),
      db.activity.count(),
    ]);
    expect(counts).toEqual([0, 0, 0, 0, 0]);
  });
});

describe('request handling', () => {
  it('rejects state-changing requests from another origin', async () => {
    const agent = await signUp();
    const post = (origin: string) =>
      agent
        .post('/api/applications')
        .set('Host', 'applyflow.test')
        .set('Origin', origin)
        .send({ title: 'Engineer', companyName: 'Acme' });
    await post('https://evil.example').expect(403);
    await post('null').expect(403);
    await post('https://applyflow.test').expect(201);
  });

  it('answers bad JSON, oversized bodies and unknown routes with JSON errors', async () => {
    const agent = await signUp();
    const malformed = await agent
      .post('/api/applications')
      .set('Content-Type', 'application/json')
      .send('{"title":')
      .expect(400);
    expect(errorOf(malformed).code).toBe('VALIDATION_ERROR');

    const huge = { title: 'x', companyName: 'y', notes: 'z'.repeat(300_000) };
    await agent.post('/api/applications').send(huge).expect(413);

    const missing = await agent.get('/api/nope').expect(404);
    expect(errorOf(missing).code).toBe('NOT_FOUND');
  });

  it('reports database health', async () => {
    await request(app).get('/api/health').expect(200, { status: 'ok' });
  });

  it.each(['/api/applications', '/api/interviews', '/api/companies', '/api/stats'])(
    'requires a session for %s',
    async (path) => {
      const res = await request(app).get(path).expect(401);
      expect(errorOf(res).code).toBe('UNAUTHENTICATED');
    },
  );
});
