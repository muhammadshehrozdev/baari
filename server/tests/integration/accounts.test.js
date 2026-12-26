import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { Session } from '../../src/models/Session.js';
import { User } from '../../src/models/User.js';
import { PASSWORD, errorOf, newPerson, useApp } from './helpers.js';

const app = useApp();

describe('accounts', () => {
  it('registers, logs out and logs in again', async () => {
    const person = await newPerson(app, 'Sana Malik');
    expect((await person.get('/api/auth/me')).body.user).toMatchObject({ name: 'Sana Malik', demo: false });
    await person.post('/api/auth/logout').expect(204);
    expect((await person.get('/api/auth/me')).body.user).toBeNull();
    await person.post('/api/auth/login').send({ email: person.email.toUpperCase(), password: PASSWORD }).expect(200);
    expect((await person.get('/api/auth/me')).body.user.name).toBe('Sana Malik');
  });

  it('never stores or returns the password, and stores only a fingerprint of the session', async () => {
    const person = request.agent(app);
    const response = await person.post('/api/auth/register')
      .send({ name: 'Usman', email: 'usman@example.com', password: PASSWORD });
    expect(JSON.stringify(response.body)).not.toMatch(/password|hash/i);
    const user = await User.findOne({ email: 'usman@example.com' }).select('+passwordHash').lean();
    expect(user.passwordHash).not.toContain(PASSWORD);
    const [cookie] = response.headers['set-cookie'];
    expect(cookie).toMatch(/HttpOnly/);
    expect(cookie).toMatch(/SameSite=Strict/);
    const token = cookie.split(';')[0].split('=')[1];
    expect(await Session.exists({ _id: token })).toBeNull();
    expect(await Session.countDocuments({ user: user._id })).toBe(1);
  });

  it('refuses a second account with the same email, also when both arrive together', async () => {
    const send = () => request(app).post('/api/auth/register')
      .send({ name: 'Twice', email: 'Twice@example.com', password: PASSWORD });
    const statuses = (await Promise.all([send(), send(), send()])).map((r) => r.status).sort();
    expect(statuses).toEqual([201, 409, 409]);
  });

  it.each([
    ['a short password', { password: 'short' }, 'password'],
    ['a wrong email', { email: 'not-an-email' }, 'email'],
    ['a name of spaces', { name: '    ' }, 'name'],
    ['an object instead of text', { email: { $ne: null } }, 'email'],
  ])('names the field for %s', async (_case, change, field) => {
    const response = await request(app).post('/api/auth/register')
      .send({ name: 'Somebody', email: 'some@example.com', password: PASSWORD, ...change });
    expect(errorOf(response)).toEqual([400, 'INVALID_INPUT']);
    expect(response.body.error.details.fields).toEqual([field]);
  });

  it('gives the same answer for a wrong password and an unknown email', async () => {
    const person = await newPerson(app, 'Hira');
    const wrong = await request(app).post('/api/auth/login').send({ email: person.email, password: 'wrong password' });
    const unknown = await request(app).post('/api/auth/login').send({ email: 'nobody@example.com', password: PASSWORD });
    expect(errorOf(wrong)).toEqual([401, 'WRONG_LOGIN']);
    expect(unknown.body).toEqual(wrong.body);
  });

  it('stops password guessing, but only for that account', async () => {
    const person = await newPerson(app, 'Target');
    const other = await newPerson(app, 'Neighbour');
    const guess = (email, password) => request(app).post('/api/auth/login').send({ email, password });
    for (let i = 0; i < 10; i += 1) await guess(person.email, `guess ${i}`).expect(401);
    expect(errorOf(await guess(person.email, PASSWORD))).toEqual([429, 'TOO_MANY_TRIES']);
    await guess(other.email, PASSWORD).expect(200);
  });

  it('keeps the limit when many guesses arrive at the same moment', async () => {
    const person = await newPerson(app, 'Hira');
    const guesses = await Promise.all(Array.from({ length: 40 }, (_, i) => (
      request(app).post('/api/auth/login').send({ email: person.email, password: `guess ${i}` }))));
    const statuses = guesses.map((response) => response.status);
    expect(statuses.filter((status) => status === 401)).toHaveLength(10);
    expect(statuses.filter((status) => status === 429)).toHaveLength(30);
  });

  it('limits the guesses at one account even when each comes from another address', async () => {
    const person = await newPerson(app, 'Farhan');
    const guess = (i) => request(app).post('/api/auth/login').set('X-Forwarded-For', `10.7.0.${i}`)
      .send({ email: person.email, password: `guess ${i}` });
    const statuses = [];
    for (let start = 0; start < 110; start += 22) {
      const answers = await Promise.all(Array.from({ length: 22 }, (_, i) => guess(start + i)));
      statuses.push(...answers.map((response) => response.status));
    }
    expect(statuses.filter((status) => status === 401)).toHaveLength(100);
    expect(statuses.filter((status) => status === 429)).toHaveLength(10);
  });

  it('does not count correct logins as guesses', async () => {
    const person = await newPerson(app, 'Nadia');
    const login = () => request(app).post('/api/auth/login').send({ email: person.email, password: PASSWORD });
    for (let i = 0; i < 12; i += 1) await login().expect(200);
  });

  it('removes invisible characters that could make a name look like another', async () => {
    const person = await newPerson(app, '\u202EAyesha\u200B Khan\u0007');
    expect((await person.get('/api/auth/me')).body.user.name).toBe('Ayesha Khan');
    const empty = await person.patch('/api/auth/me').send({ name: '\u200B\u200B\u200B' });
    expect(errorOf(empty)).toEqual([400, 'INVALID_INPUT']);
    // Letters that Urdu needs stay as they are.
    await person.patch('/api/auth/me').send({ name: 'عائشہ خان' }).expect(200);
    expect((await person.get('/api/auth/me')).body.user.name).toBe('عائشہ خان');
  });

  it('changes the password and logs out every other device', async () => {
    const laptop = await newPerson(app, 'Zain');
    const phone = request.agent(app);
    await phone.post('/api/auth/login').send({ email: laptop.email, password: PASSWORD }).expect(200);
    const wrong = await laptop.post('/api/auth/password').send({ current: 'not this one', next: 'new password 1' });
    expect(errorOf(wrong)).toEqual([400, 'WRONG_PASSWORD']);
    await laptop.post('/api/auth/password').send({ current: PASSWORD, next: 'new password 1' }).expect(204);
    expect((await laptop.get('/api/auth/me')).body.user.name).toBe('Zain');
    expect((await phone.get('/api/auth/me')).body.user).toBeNull();
  });

  it('ignores an expired session even before the database removes it', async () => {
    const person = await newPerson(app, 'Old');
    await Session.updateMany({ user: person.id }, { $set: { expiresAt: new Date(Date.now() - 1000) } });
    expect((await person.get('/api/auth/me')).body.user).toBeNull();
  });

  it('saves name and language', async () => {
    const person = await newPerson(app, 'Nadia');
    const { body } = await person.patch('/api/auth/me').send({ name: 'Nadia Iqbal', language: 'ur', demoGroup: 'x' });
    expect(body.user).toMatchObject({ name: 'Nadia Iqbal', language: 'ur', demo: false });
  });
});

describe('requests from elsewhere', () => {
  const register = () => request(app).post('/api/auth/register').send({});

  it('refuses a change sent by another website', async () => {
    expect(errorOf(await register().set('Origin', 'https://evil.example'))).toEqual([403, 'BLOCKED_ORIGIN']);
    expect(errorOf(await register().set('Origin', 'null'))).toEqual([403, 'BLOCKED_ORIGIN']);
    expect(errorOf(await register().set('Sec-Fetch-Site', 'cross-site'))).toEqual([403, 'BLOCKED_ORIGIN']);
  });

  it('accepts a change sent by this website', async () => {
    const response = await register().set('Host', 'baari.test').set('Origin', 'https://baari.test');
    expect(errorOf(response)).toEqual([400, 'INVALID_INPUT']);
  });

  it('answers broken JSON and unknown addresses clearly', async () => {
    const broken = await request(app).post('/api/auth/login').set('Content-Type', 'application/json').send('{"a":');
    expect(errorOf(broken)).toEqual([400, 'INVALID_INPUT']);
    expect(errorOf(await request(app).get('/api/nothing-here'))).toEqual([404, 'NOT_FOUND']);
  });

  it('needs a login for committees and payments', async () => {
    expect(errorOf(await request(app).get('/api/committees'))).toEqual([401, 'LOGIN_REQUIRED']);
    expect(errorOf(await request(app).get(`/api/payments/${'a'.repeat(24)}/photo`))).toEqual([401, 'LOGIN_REQUIRED']);
  });
});
