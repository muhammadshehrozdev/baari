import { beforeAll, describe, expect, it } from 'vitest';
import request from 'supertest';
import { verifyDraw } from '../../../shared/draw.js';
import { addMonths } from '../../src/domain/schedule.js';
import { Committee } from '../../src/models/Committee.js';
import {
  drawnCommittee, errorOf, join, lastMonth, newCommittee, newPerson, nextWeek, read, sealedCommittee, useApp,
} from './helpers.js';

const app = useApp();
let ayesha;
let bilal;
let sana;
let outsider;

beforeAll(async () => {
  [ayesha, bilal, sana, outsider] = await Promise.all(
    ['Ayesha', 'Bilal', 'Sana', 'Outsider'].map((name) => newPerson(app, name)),
  );
});

const idOf = (url) => url.split('/').pop();
const inviteOf = async (url) => (await read(ayesha, url)).inviteCode;

describe('forming a committee', () => {
  it('starts with the organizer inside and works out the pot', async () => {
    const committee = await read(ayesha, await newCommittee(ayesha, { amount: 2500, seats: 4 }));
    expect(committee).toMatchObject({
      status: 'forming', amount: 2500, seats: 4, pot: 10000, role: { organizer: true, member: true }, draw: null,
    });
    expect(committee.members.map((m) => m.name)).toEqual(['Ayesha']);
  });

  it('lets an organizer run a committee without a seat in it', async () => {
    const committee = await read(ayesha, await newCommittee(ayesha, { joining: false }));
    expect(committee.members).toEqual([]);
    expect(committee.role).toEqual({ organizer: true, member: false });
  });

  it.each([
    ['one seat', { seats: 1 }], ['25 seats', { seats: 25 }], ['no money', { amount: 0 }],
    ['half a rupee', { amount: 100.5 }], ['a date that does not exist', { startDate: '2027-02-30' }],
  ])('refuses %s', async (_case, change) => {
    const response = await ayesha.post('/api/committees')
      .send({ name: 'Wrong', amount: 1000, seats: 3, startDate: nextWeek, ...change });
    expect(errorOf(response)).toEqual([400, 'INVALID_INPUT']);
  });

  it('refuses a start date in the past', async () => {
    const response = await ayesha.post('/api/committees')
      .send({ name: 'Past', amount: 1000, seats: 3, startDate: lastMonth });
    expect(errorOf(response)).toEqual([400, 'START_DATE_PASSED']);
  });

  it('shows an invited visitor the plan before they log in, and nothing about the members', async () => {
    const url = await newCommittee(ayesha);
    const { body } = await request(app).get(`/api/invites/${await inviteOf(url)}`).expect(200);
    expect(body.invite).toEqual({
      name: 'Test committee', amount: 1000, seats: 3, pot: 3000, startDate: nextWeek, organizer: 'Ayesha',
      seatsLeft: 2, open: true, waiting: false, committeeId: null,
    });
  });

  it('keeps a person outside until the organizer approves them', async () => {
    const url = await newCommittee(ayesha);
    await bilal.post(`/api/invites/${await inviteOf(url)}`).expect(204);
    expect(errorOf(await bilal.get(url))).toEqual([404, 'NOT_FOUND']);
    expect((await bilal.get('/api/committees')).body.waiting.map((w) => w.id)).toContain(idOf(url));
    expect((await read(ayesha, url)).requests).toMatchObject([
      { id: bilal.id, name: 'Bilal', record: { onTime: 0, late: 0 } },
    ]);
    expect(errorOf(await bilal.post(`/api/invites/${await inviteOf(url)}`))).toEqual([409, 'ALREADY_JOINED']);

    await ayesha.post(`${url}/members/${bilal.id}`).expect(204);
    const seenByBilal = await read(bilal, url);
    expect(seenByBilal.members.map((m) => m.name)).toEqual(['Ayesha', 'Bilal']);
    expect(seenByBilal).not.toHaveProperty('inviteCode');
    expect(seenByBilal).not.toHaveProperty('requests');
  });

  it('gives the last seat to one person when two are approved at the same moment', async () => {
    const url = await newCommittee(ayesha, { seats: 2 });
    const code = await inviteOf(url);
    await bilal.post(`/api/invites/${code}`).expect(204);
    await sana.post(`/api/invites/${code}`).expect(204);
    const answers = await Promise.all([bilal, sana].map((p) => ayesha.post(`${url}/members/${p.id}`)));
    expect(answers.map((r) => r.status).sort()).toEqual([204, 409]);
    expect((await read(ayesha, url)).members).toHaveLength(2);
    expect(errorOf(await outsider.post(`/api/invites/${code}`))).toEqual([409, 'COMMITTEE_FULL']);
  });

  it('keeps every request when several people ask together', async () => {
    const url = await newCommittee(ayesha, { seats: 10 });
    const code = await inviteOf(url);
    const answers = await Promise.all([bilal, sana, outsider].map((p) => p.post(`/api/invites/${code}`)));
    expect(answers.map((r) => r.status)).toEqual([204, 204, 204]);
    expect((await read(ayesha, url)).requests).toHaveLength(3);
  });

  it('stops an old invite link when a new one is made', async () => {
    const url = await newCommittee(ayesha);
    const old = await inviteOf(url);
    const { body } = await ayesha.post(`${url}/invite`).expect(200);
    expect(body.inviteCode).not.toBe(old);
    expect(errorOf(await bilal.post(`/api/invites/${old}`))).toEqual([404, 'NOT_FOUND']);
  });

  it('lets a member leave and the organizer remove a member, but no member remove another', async () => {
    const url = await newCommittee(ayesha);
    await join(ayesha, url, bilal);
    await join(ayesha, url, sana);
    expect(errorOf(await bilal.delete(`${url}/members/${sana.id}`))).toEqual([403, 'ORGANIZER_ONLY']);
    await bilal.delete(`${url}/members/${bilal.id}`).expect(204);
    await ayesha.delete(`${url}/members/${sana.id}`).expect(204);
    expect((await read(ayesha, url)).members.map((m) => m.name)).toEqual(['Ayesha']);
  });

  it('changes date and seats, but never below the people already in', async () => {
    const url = await newCommittee(ayesha);
    await join(ayesha, url, bilal);
    await join(ayesha, url, sana);
    const later = addMonths(nextWeek, 1);
    expect(errorOf(await ayesha.patch(url).send({ startDate: later, seats: 2 }))).toEqual([409, 'SEATS_TOO_FEW']);
    await ayesha.patch(url).send({ startDate: later, seats: 5 }).expect(204);
    expect(await read(ayesha, url)).toMatchObject({ startDate: later, seats: 5, pot: 5000 });
    expect(errorOf(await bilal.patch(url).send({ startDate: later, seats: 6 }))).toEqual([403, 'ORGANIZER_ONLY']);
  });
});

describe('the draw', () => {
  it('needs every seat filled before sealing', async () => {
    const url = await newCommittee(ayesha);
    expect(errorOf(await ayesha.post(`${url}/seal`))).toEqual([409, 'SEATS_NOT_FULL']);
  });

  it('is not sealed with a first payment date that has passed', async () => {
    const url = await newCommittee(ayesha, { seats: 2 });
    await join(ayesha, url, bilal);
    await Committee.updateOne({ _id: idOf(url) }, { $set: { startDate: lastMonth } });
    expect(errorOf(await ayesha.post(`${url}/seal`))).toEqual([400, 'START_DATE_PASSED']);
  });

  it('never shows the secret or the numbers of others before the draw', async () => {
    const url = await sealedCommittee(ayesha, [bilal, sana]);
    await bilal.put(`${url}/number`).send({ number: 424242 }).expect(204);
    const { draw: { secret } } = await Committee.findById(idOf(url)).select('+draw.secret').lean();
    expect(secret).toMatch(/^[0-9a-f]{64}$/);
    for (const person of [ayesha, sana]) {
      for (const path of [url, '/api/committees', `${url}/activity`, `${url}/draw`]) {
        const text = (await person.get(path)).text;
        expect(text).not.toContain(secret);
        expect(text).not.toContain('424242');
      }
    }
    expect((await read(bilal, url)).draw.myNumber).toBe(424242);
    expect((await read(sana, url)).members.find((m) => m.name === 'Bilal').gaveNumber).toBe(true);
    expect(errorOf(await sana.get(`${url}/draw`))).toEqual([409, 'DRAW_NOT_DONE']);
  });

  it('waits for every number, for at most a day', async () => {
    const url = await sealedCommittee(ayesha, [bilal]);
    await bilal.put(`${url}/number`).send({ number: 0 }).expect(204);
    expect(errorOf(await ayesha.post(`${url}/draw`))).toEqual([409, 'NUMBERS_MISSING']);
    await Committee.updateOne({ _id: idOf(url) }, { $set: { 'draw.sealedAt': new Date(Date.now() - 25 * 3600000) } });
    await ayesha.post(`${url}/draw`).expect(204);
    const { record } = (await bilal.get(`${url}/draw`)).body;
    expect(record.entries.find((e) => e.name === 'Ayesha').number).toBeNull();
    expect(record.entries.find((e) => e.name === 'Bilal').number).toBe(0);
    expect((await verifyDraw(record)).ok).toBe(true);
  });

  it('gives every member one turn, and a record that anyone can check', async () => {
    const url = await drawnCommittee(ayesha, [bilal, sana], { startDate: nextWeek });
    const committee = await read(sana, url);
    expect(committee).toMatchObject({ status: 'active', currentRound: 1 });
    expect(committee.members.map((m) => m.turn).sort()).toEqual([1, 2, 3]);
    expect(committee.rounds.map((r) => r.dueDate)).toEqual([nextWeek, addMonths(nextWeek, 1), addMonths(nextWeek, 2)]);
    const { record } = (await sana.get(`${url}/draw`)).body;
    expect(await verifyDraw(record)).toMatchObject({ ok: true });
    expect(record.order).toEqual(committee.rounds.map((r) => r.recipientId));
  });

  it('produces the seal that members saw before they gave a number', async () => {
    const url = await sealedCommittee(ayesha, [bilal]);
    const { seal } = (await read(bilal, url)).draw;
    for (const person of [ayesha, bilal]) await person.put(`${url}/number`).send({ number: 5 }).expect(204);
    await ayesha.post(`${url}/draw`).expect(204);
    expect((await bilal.get(`${url}/draw`)).body.record.seal).toBe(seal);
  });

  it('happens once, however often the button is pressed', async () => {
    const url = await sealedCommittee(ayesha, [bilal, sana]);
    await Promise.all([ayesha, bilal, sana].map((p, i) => p.put(`${url}/number`).send({ number: i }).expect(204)));
    const answers = await Promise.all([1, 2, 3, 4].map(() => ayesha.post(`${url}/draw`)));
    expect(answers.filter((r) => r.status === 204)).toHaveLength(1);
    expect(answers.filter((r) => r.body.error?.code === 'ALREADY_DRAWN')).toHaveLength(3);
    const drawnLines = (await ayesha.get(`${url}/activity`)).body.activity.filter((l) => l.type === 'drawn');
    expect(drawnLines).toHaveLength(1);
    for (const attempt of [
      ayesha.delete(`${url}/seal`), bilal.put(`${url}/number`).send({ number: 9 }), ayesha.delete(url),
    ]) expect(errorOf(await attempt)).toEqual([409, 'ALREADY_DRAWN']);
  });

  it('keeps every number when a full committee of 24 sends them at the same moment', async () => {
    const people = await Promise.all(Array.from({ length: 23 }, (_, i) => newPerson(app, `Member ${i}`)));
    const url = await sealedCommittee(sana, people);
    const answers = await Promise.all([sana, ...people].map((p, i) => p.put(`${url}/number`).send({ number: i })));
    expect(answers.filter((r) => r.status !== 204)).toEqual([]);
    expect((await read(sana, url)).members.every((m) => m.gaveNumber)).toBe(true);
  });

  it('belongs to the organizer', async () => {
    const url = await sealedCommittee(ayesha, [bilal]);
    for (const attempt of [bilal.post(`${url}/draw`), bilal.delete(`${url}/seal`), bilal.delete(url)]) {
      expect(errorOf(await attempt)).toEqual([403, 'ORGANIZER_ONLY']);
    }
  });

  it('freezes the member list while sealed and starts fresh after unsealing', async () => {
    const url = await sealedCommittee(ayesha, [bilal]);
    const before = (await read(bilal, url)).draw.seal;
    await bilal.put(`${url}/number`).send({ number: 7 }).expect(204);
    expect(errorOf(await bilal.delete(`${url}/members/${bilal.id}`))).toEqual([409, 'COMMITTEE_NOT_OPEN']);
    expect(errorOf(await outsider.post(`/api/invites/${await inviteOf(url)}`))).toEqual([409, 'COMMITTEE_NOT_OPEN']);
    await ayesha.delete(`${url}/seal`).expect(204);
    await ayesha.post(`${url}/seal`).expect(204);
    const after = (await read(bilal, url)).draw;
    expect(after.seal).not.toBe(before);
    expect(after.myNumber).toBeNull();
  });

  it.each([[-1], [1000000], [1.5], ['7'], [null]])('refuses %s as a number', async (number) => {
    const url = await sealedCommittee(ayesha, [bilal]);
    expect(errorOf(await bilal.put(`${url}/number`).send({ number }))).toEqual([400, 'INVALID_INPUT']);
  });
});

describe('outsiders', () => {
  it('get the same answer as for a committee that does not exist', async () => {
    const url = await drawnCommittee(ayesha, [bilal]);
    const missing = `/api/committees/${'f'.repeat(24)}`;
    for (const path of ['', '/activity', '/draw']) {
      const real = await outsider.get(url + path);
      expect(errorOf(real)).toEqual([404, 'NOT_FOUND']);
      expect(real.body).toEqual((await outsider.get(missing + path)).body);
    }
    for (const attempt of [
      outsider.post(`${url}/draw`), outsider.delete(url), outsider.put(`${url}/number`).send({ number: 1 }),
      outsider.post(`${url}/payments`).field({ round: 1, method: 'cash' }),
      outsider.post(`${url}/rounds/1/hand-over`).send({ method: 'cash' }), outsider.post(`${url}/rounds/1/received`),
    ]) expect(errorOf(await attempt)).toEqual([404, 'NOT_FOUND']);
    expect(errorOf(await outsider.get('/api/committees/not-an-id'))).toEqual([404, 'NOT_FOUND']);
  });
});

describe('deleting', () => {
  it('removes a committee that has not been drawn', async () => {
    const url = await sealedCommittee(sana, [bilal]);
    await sana.delete(url).expect(204);
    expect(errorOf(await bilal.get(url))).toEqual([404, 'NOT_FOUND']);
  });
});
