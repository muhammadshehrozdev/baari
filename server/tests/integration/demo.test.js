import mongoose from 'mongoose';
import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { verifyDraw } from '../../../shared/draw.js';
import { errorOf, newCommittee, newPerson, read, useApp } from './helpers.js';

const app = useApp();

async function demo(role) {
  const agent = request.agent(app);
  const { body } = await agent.post('/api/demo').send({ role }).expect(201);
  return Object.assign(agent, { user: body.user });
}

describe('the demo', () => {
  it('starts without an account, with something to do for each role', async () => {
    const organizer = await demo('organizer');
    const member = await demo('member');
    expect(organizer.user).toMatchObject({ name: 'Ayesha Khan', demo: true, email: null });
    expect(member.user.name).toBe('Bilal Ahmed');
    const types = async (agent) => (await agent.get('/api/committees')).body.todos.map((t) => t.type);
    expect(await types(organizer)).toEqual(expect.arrayContaining(['check_payments', 'give_number', 'review_requests']));
    expect(await types(member)).toEqual(expect.arrayContaining(['pay', 'give_number']));
  });

  it('contains a real draw that passes the check', async () => {
    const organizer = await demo('organizer');
    const { committees } = (await organizer.get('/api/committees')).body;
    const office = committees.find((c) => c.status === 'active');
    const { record } = (await organizer.get(`/api/committees/${office.id}/draw`)).body;
    expect((await verifyDraw(record)).ok).toBe(true);
  });

  it('lets a visitor finish a draw alone', async () => {
    const organizer = await demo('organizer');
    const { committees } = (await organizer.get('/api/committees')).body;
    const url = `/api/committees/${committees.find((c) => c.status === 'sealed').id}`;
    await organizer.put(`${url}/number`).send({ number: 786 }).expect(204);
    await organizer.post(`${url}/draw`).expect(204);
    expect((await read(organizer, url)).status).toBe('active');
  });

  it('switches person inside one demo and never into another', async () => {
    const mine = await demo('organizer');
    const other = await demo('organizer');
    const { people } = (await mine.get('/api/demo/people')).body;
    expect(people).toHaveLength(10);
    const { body } = await mine.post('/api/demo/switch').send({ personId: people[1].id }).expect(200);
    expect(body.user.name).toBe('Bilal Ahmed');
    expect(errorOf(await other.post('/api/demo/switch').send({ personId: people[1].id }))).toEqual([404, 'NOT_FOUND']);

    const real = await newPerson(app, 'Real');
    expect(errorOf(await real.get('/api/demo/people'))).toEqual([404, 'NOT_FOUND']);
    expect(errorOf(await real.post('/api/demo/switch').send({ personId: people[1].id }))).toEqual([404, 'NOT_FOUND']);
  });

  it('is kept apart from real committees in both directions', async () => {
    const visitor = await demo('organizer');
    const real = await newPerson(app, 'Real');
    const realCode = (await read(real, await newCommittee(real))).inviteCode;
    const demoCode = (await read(visitor, await newCommittee(visitor))).inviteCode;
    expect(errorOf(await visitor.post(`/api/invites/${realCode}`))).toEqual([404, 'NOT_FOUND']);
    expect(errorOf(await real.post(`/api/invites/${demoCode}`))).toEqual([404, 'NOT_FOUND']);
  });

  it('puts an end date on everything it stores, also on what the visitor adds', async () => {
    const visitor = await demo('organizer');
    const url = await newCommittee(visitor, { seats: 2 });
    await visitor.get(url).expect(200);
    const demoUsers = await mongoose.models.User.find({ demoGroup: /./ }).setOptions({ sanitizeFilter: false }).lean();
    expect(demoUsers.every((u) => u.expiresAt)).toBe(true);
    const demoCommittees = await mongoose.models.Committee.find({ demoGroup: /./ }).setOptions({ sanitizeFilter: false }).lean();
    expect(demoCommittees.length).toBeGreaterThan(3);
    const ids = demoCommittees.map((c) => String(c._id));
    const stored = [
      ...demoCommittees,
      ...(await mongoose.models.Payment.find().lean()).filter((d) => ids.includes(String(d.committee))),
      ...(await mongoose.models.Activity.find().lean()).filter((d) => ids.includes(String(d.committee))),
    ];
    expect(stored.every((d) => d.expiresAt instanceof Date)).toBe(true);
    for (const name of ['User', 'Committee', 'Payment', 'Activity', 'Proof', 'Session', 'RateLimit']) {
      const indexes = await mongoose.models[name].collection.indexes();
      expect(indexes.some((i) => i.key.expiresAt && i.expireAfterSeconds === 0), name).toBe(true);
    }
  });

  it('does not give a visitor new limits with every new demo', async () => {
    const from = (person) => person.set('X-Forwarded-For', '10.9.9.9');
    const first = from(await demo('member'));
    const second = from(await demo('member'));
    const url = `/api/committees/${(await first.get('/api/committees')).body.committees[0].id}`;
    for (let i = 0; i < 60; i += 1) await first.post(`${url}/payments`);
    expect(errorOf(await second.post(`${url}/payments`))).toEqual([429, 'TOO_MANY_TRIES']);
  });

  it('cannot change a password and is limited per visitor', async () => {
    const visitor = await demo('member');
    const response = await visitor.post('/api/auth/password').send({ current: 'whatever', next: 'long enough' });
    expect(errorOf(response)).toEqual([403, 'DEMO_ACCOUNT']);
    let last;
    for (let i = 0; i < 21; i += 1) last = await request(app).post('/api/demo').send({ role: 'member' });
    expect(errorOf(last)).toEqual([429, 'TOO_MANY_TRIES']);
  });
});
