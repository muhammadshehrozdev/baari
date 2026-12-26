import sharp from 'sharp';
import { beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { Committee } from '../../src/models/Committee.js';
import { Payment } from '../../src/models/Payment.js';
import { Proof } from '../../src/models/Proof.js';
import {
  drawnCommittee, errorOf, lastMonth, newCommittee, newPerson, nextWeek, read, today, useApp,
} from './helpers.js';

const app = useApp();
let ayesha;
let bilal;
let sana;
let everyone;
let url;
let photo;

beforeAll(async () => {
  everyone = await Promise.all(['Ayesha', 'Bilal', 'Sana'].map((name) => newPerson(app, name)));
  [ayesha, bilal, sana] = everyone;
  photo = await sharp({ create: { width: 2000, height: 900, channels: 3, background: '#0e9aa7' } })
    .withExif({ IFD0: { Copyright: 'home address' } }).jpeg().toBuffer();
});
beforeEach(async () => { url = await drawnCommittee(ayesha, [bilal, sana]); });

const pay = (person, round = 1, fields = {}) => person.post(`${url}/payments`)
  .field({ round, method: 'easypaisa', ...fields });
const paymentOf = async (person, round = 1, reader = ayesha) => (
  (await read(reader, url)).rounds[round - 1].payments[person.id]);
const confirm = async (person, round = 1) => ayesha.post(`/api/payments/${(await paymentOf(person, round)).id}/confirm`);
const reject = async (person, reason = 'Not in the account') => (
  ayesha.post(`/api/payments/${(await paymentOf(person)).id}/reject`).send({ reason }));
const handOver = (round, body = {}) => ayesha.post(`${url}/rounds/${round}/hand-over`).send({ method: 'cash', ...body });
const setStart = (date) => Committee.updateOne({ _id: url.split('/').pop() }, { $set: { 'rounds.0.dueDate': date } });

async function everyonePays(round) {
  for (const person of everyone) {
    await pay(person, round).expect(204);
    await (await confirm(person, round));
  }
}

const recipientOf = async (round) => {
  const { recipientId } = (await read(ayesha, url)).rounds[round - 1];
  return everyone.find((p) => p.id === recipientId);
};

describe('a payment', () => {
  it('goes from the member to the organizer and is confirmed', async () => {
    await pay(bilal, 1, { note: 'Sent today' }).expect(204);
    expect(await paymentOf(bilal)).toMatchObject({ status: 'submitted', paidOn: today, onTime: true, note: 'Sent today' });
    expect((await confirm(bilal)).status).toBe(204);
    const round = (await read(sana, url)).rounds[0];
    expect(round.confirmed).toBe(1);
    expect(round.payments[bilal.id].status).toBe('confirmed');
  });

  it('cannot be sent twice, not even at the same moment', async () => {
    const answers = await Promise.all([1, 2, 3].map(() => pay(bilal).attach('photo', photo, 'slip.jpg')));
    expect(answers.map((r) => r.status).sort()).toEqual([204, 409, 409]);
    expect(await Payment.countDocuments({ member: bilal.id, round: 1, committee: url.split('/').pop() })).toBe(1);
    // The photos of the refused copies are gone, the photo of the accepted one is still there.
    const kept = await Payment.findOne({ committee: url.split('/').pop() }).lean();
    expect((await Proof.find().select('_id').lean()).map((p) => String(p._id))).toEqual([String(kept.proof)]);
  });

  it('can be sent again after the organizer sends it back with a reason', async () => {
    await pay(bilal).expect(204);
    expect((await reject(bilal)).status).toBe(204);
    expect(await paymentOf(bilal)).toMatchObject({ status: 'rejected', reason: 'Not in the account' });
    await pay(bilal, 1, { method: 'bank' }).expect(204);
    expect(await paymentOf(bilal)).toMatchObject({ status: 'submitted', method: 'bank', reason: '' });
  });

  it('is judged only by the organizer', async () => {
    await pay(bilal).expect(204);
    const { id } = await paymentOf(bilal);
    for (const person of [bilal, sana]) {
      expect(errorOf(await person.post(`/api/payments/${id}/confirm`))).toEqual([403, 'ORGANIZER_ONLY']);
      expect(errorOf(await person.post(`/api/payments/${id}/reject`).send({ reason: 'No way' }))).toEqual([403, 'ORGANIZER_ONLY']);
    }
    await confirm(bilal);
    expect(errorOf(await confirm(bilal))).toEqual([409, 'PAYMENT_ALREADY_DECIDED']);
  });

  it('is late when it is sent after the due date', async () => {
    await setStart(lastMonth);
    await pay(bilal).expect(204);
    expect(await paymentOf(bilal)).toMatchObject({ onTime: false });
  });

  it('can be written down by the organizer, with the day the cash was given', async () => {
    const record = (body) => ayesha.post(`${url}/payments/record`)
      .send({ round: 1, memberId: sana.id, method: 'cash', paidOn: lastMonth, ...body });
    expect(errorOf(await record({ paidOn: nextWeek }))).toEqual([400, 'INVALID_INPUT']);
    await record().expect(204);
    expect(await paymentOf(sana)).toMatchObject({ status: 'confirmed', paidOn: lastMonth, recordedByOrganizer: true });
    expect(errorOf(await record())).toEqual([409, 'ALREADY_PAID']);
    const byMember = await bilal.post(`${url}/payments/record`)
      .send({ round: 1, memberId: bilal.id, method: 'cash', paidOn: today });
    expect(errorOf(byMember)).toEqual([403, 'ORGANIZER_ONLY']);
  });

  it('needs a month that exists and a committee that has been drawn', async () => {
    expect(errorOf(await pay(bilal, 4))).toEqual([404, 'NOT_FOUND']);
    expect(errorOf(await pay(bilal, 0))).toEqual([400, 'INVALID_INPUT']);
    url = await newCommittee(ayesha);
    expect(errorOf(await pay(ayesha))).toEqual([409, 'NOT_ACTIVE']);
  });
});

describe('a photo of the receipt', () => {
  const photoOf = async (person, reader) => reader.get(`/api/payments/${(await paymentOf(person)).id}/photo`);

  it('is made smaller, loses its hidden data and is seen only by payer and organizer', async () => {
    await pay(bilal).attach('photo', photo, 'slip.jpg').expect(204);
    for (const reader of [bilal, ayesha]) {
      const response = await photoOf(bilal, reader);
      expect(response.headers['content-type']).toBe('image/jpeg');
      expect(response.headers['cache-control']).toContain('no-store');
      const image = await sharp(response.body).metadata();
      expect(image.width).toBe(1400);
      expect(image.exif).toBeUndefined();
    }
    expect(errorOf(await photoOf(bilal, sana))).toEqual([404, 'NOT_FOUND']);
    expect(await paymentOf(bilal, 1, sana)).not.toHaveProperty('hasProof');
  });

  it('hides the note and the reason from other members', async () => {
    await pay(bilal, 1, { note: 'Salary was late' }).expect(204);
    await reject(bilal, 'Only half arrived');
    const text = JSON.stringify(await read(sana, url));
    expect(text).not.toContain('Salary was late');
    expect(text).not.toContain('Only half arrived');
  });

  it.each([
    ['text named .jpg', Buffer.from('this is not a photo')],
    ['an SVG with a script', Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>')],
    ['an empty file', Buffer.alloc(0)],
    ['a file that only begins like a photo', Buffer.concat([Buffer.from([0xff, 0xd8, 0xff]), Buffer.alloc(200, 7)])],
  ])('refuses %s and stores nothing', async (_case, file) => {
    const response = await pay(bilal).attach('photo', file, 'slip.jpg');
    expect(errorOf(response)).toEqual([400, 'NOT_A_PHOTO']);
    expect(await paymentOf(bilal)).toBeUndefined();
  });

  it.each(['png', 'webp'])('accepts a %s file as well', async (format) => {
    await pay(bilal).attach('photo', await sharp(photo).toFormat(format).toBuffer(), `slip.${format}`).expect(204);
    expect((await sharp((await photoOf(bilal, bilal)).body).metadata()).format).toBe('jpeg');
  });

  it('refuses a file that is too big', async () => {
    const response = await pay(bilal).attach('photo', Buffer.alloc(4 * 1024 * 1024 + 1), 'slip.jpg');
    expect(errorOf(response)).toEqual([413, 'PHOTO_TOO_BIG']);
  });
});

describe('the pot', () => {
  it('goes round until everyone has had a turn', async () => {
    for (const round of [1, 2, 3]) {
      await everyonePays(round);
      expect((await handOver(round)).status).toBe(204);
      const recipient = await recipientOf(round);
      if (recipient !== ayesha) {
        expect((await read(ayesha, url)).rounds[round - 1].state).toBe('handed_over');
        await recipient.post(`${url}/rounds/${round}/received`).expect(204);
      }
      expect((await read(ayesha, url)).rounds[round - 1].state).toBe('done');
    }
    expect((await read(bilal, url)).status).toBe('completed');
  });

  it('is not handed over with missing shares unless the organizer says so', async () => {
    await pay(bilal).expect(204);
    await confirm(bilal);
    const refused = await handOver(1);
    expect(errorOf(refused)).toEqual([409, 'PAYMENTS_MISSING']);
    expect(refused.body.error.details).toEqual({ missing: 2 });
    await handOver(1, { acceptMissing: true }).expect(204);
    expect((await read(sana, url)).rounds[0].missing).toBe(2);
    // The two who had not paid still owe the money and can still pay.
    await pay(sana).expect(204);
    expect((await confirm(sana)).status).toBe(204);
  });

  it('is handed over once, in order, and only by the organizer', async () => {
    const early = await handOver(2, { acceptMissing: true });
    expect(errorOf(early)).toEqual([409, 'NOT_THIS_TURN']);
    const byMember = await bilal.post(`${url}/rounds/1/hand-over`).send({ method: 'cash', acceptMissing: true });
    expect(errorOf(byMember)).toEqual([403, 'ORGANIZER_ONLY']);
    const answers = await Promise.all([1, 2].map(() => handOver(1, { acceptMissing: true })));
    expect(answers.map((r) => r.status).sort()).toEqual([204, 409]);
  });

  it('is confirmed only by the person whose turn it is, after it was handed over', async () => {
    const recipient = await recipientOf(1);
    expect(errorOf(await recipient.post(`${url}/rounds/1/received`))).toEqual([409, 'NOT_THIS_TURN']);
    await handOver(1, { acceptMissing: true }).expect(204);
    const other = everyone.find((p) => p !== recipient);
    expect(errorOf(await other.post(`${url}/rounds/1/received`))).toEqual([403, 'NOT_YOUR_TURN']);
  });

  it('can be taken back until the other person confirms it', async () => {
    await handOver(1, { acceptMissing: true }).expect(204);
    await ayesha.delete(`${url}/rounds/1/hand-over`).expect(204);
    expect((await read(ayesha, url)).rounds[0]).toMatchObject({ state: 'collecting', missing: 0 });
    await handOver(1, { acceptMissing: true }).expect(204);
    const recipient = await recipientOf(1);
    if (recipient === ayesha) return;
    await recipient.post(`${url}/rounds/1/received`).expect(204);
    expect(errorOf(await ayesha.delete(`${url}/rounds/1/hand-over`))).toEqual([409, 'CANNOT_UNDO']);
  });

  it('locks confirmed payments once it has been handed over', async () => {
    await pay(bilal).expect(204);
    await confirm(bilal);
    expect((await reject(bilal)).status).toBe(204);
    await pay(bilal).expect(204);
    await confirm(bilal);
    await handOver(1, { acceptMissing: true }).expect(204);
    expect(errorOf(await reject(bilal))).toEqual([409, 'PAYMENT_ALREADY_DECIDED']);
  });
});

describe('records and to-dos', () => {
  const todosOf = async (person) => (await person.get('/api/committees')).body.todos
    .filter((t) => url.endsWith(t.committeeId)).map(({ type, round, count }) => [type, round ?? count]);

  it('tell each person what to do next', async () => {
    expect(await todosOf(bilal)).toEqual([['pay', 1]]);
    await pay(bilal).expect(204);
    expect(await todosOf(bilal)).toEqual([]);
    expect(await todosOf(ayesha)).toEqual([['pay', 1], ['check_payments', 1]]);
    await reject(bilal);
    expect(await todosOf(bilal)).toEqual([['pay_again', 1]]);
    await pay(bilal).expect(204);
    await confirm(bilal);
    for (const person of [ayesha, sana]) {
      await pay(person).expect(204);
      await confirm(person);
    }
    expect(await todosOf(ayesha)).toEqual([['hand_over', 1]]);
  });

  it('show an organizer how reliably a new person has paid before', async () => {
    const zain = await newPerson(app, 'Zain');
    url = await drawnCommittee(ayesha, [zain]);
    await pay(zain, 1).expect(204);
    await confirm(zain, 1);
    await setStart(lastMonth);
    await Committee.updateOne({ _id: url.split('/').pop() }, { $set: { 'rounds.1.dueDate': lastMonth } });
    await pay(zain, 2).expect(204);
    await confirm(zain, 2);

    const next = await newCommittee(bilal);
    await zain.post(`/api/invites/${(await read(bilal, next)).inviteCode}`).expect(204);
    expect((await read(bilal, next)).requests[0].record).toEqual({ onTime: 1, late: 1 });
  });
});
