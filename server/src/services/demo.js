import { randomBytes } from 'node:crypto';
import mongoose from 'mongoose';
import { drawOrder, sealOf } from '../../../shared/draw.js';
import { DEMO_MS } from '../domain/limits.js';
import { addMonths, dateInPakistan, dueDateOf } from '../domain/schedule.js';
import { check } from '../lib/errors.js';
import { Activity } from '../models/Activity.js';
import { Committee } from '../models/Committee.js';
import { Payment } from '../models/Payment.js';
import { User } from '../models/User.js';

const DAY = 24 * 60 * 60 * 1000;
const PEOPLE = [
  'Ayesha Khan', 'Bilal Ahmed', 'Sana Malik', 'Usman Tariq', 'Hira Javed',
  'Zain Abbas', 'Nadia Iqbal', 'Farhan Sheikh', 'Maryam Aslam', 'Kamran Butt',
];
// The two people a visitor can start as.
const STARTING_PERSON = { organizer: 0, member: 1 };

const daysAgo = (days) => new Date(Date.now() - days * DAY);
const someNumber = () => randomBytes(4).readUInt32BE() % 1_000_000;

function committeeOf(world, { name, amount, seats, startDate, people, waiting = [], ageInDays }) {
  const member = (status) => (user) => ({ user: user._id, status, since: daysAgo(ageInDays), number: null });
  return {
    _id: new mongoose.Types.ObjectId(),
    name,
    amount,
    seats,
    startDate,
    status: 'forming',
    organizer: world.people[0]._id,
    inviteCode: randomBytes(9).toString('base64url'),
    members: [...people.map(member('approved')), ...waiting.map(member('requested'))],
    rounds: [],
    demoGroup: world.group,
    expiresAt: world.expiresAt,
    createdAt: daysAgo(ageInDays),
  };
}

async function seal(committee, sealedDaysAgo) {
  const secret = randomBytes(32).toString('hex');
  const memberIds = committee.members.map((m) => String(m.user));
  committee.status = 'sealed';
  committee.draw = {
    seal: await sealOf({ committeeId: String(committee._id), memberIds, secret }),
    secret,
    sealedAt: daysAgo(sealedDaysAgo),
    drawnAt: null,
  };
  committee.members.forEach((m) => { m.number = someNumber(); });
}

// A real draw with the real rules, so the "check the draw" page works in the demo as well.
async function draw(committee, drawnDaysAgo) {
  await seal(committee, drawnDaysAgo + 1);
  const order = await drawOrder({
    committeeId: String(committee._id),
    secret: committee.draw.secret,
    entries: committee.members.map((m) => ({ memberId: String(m.user), number: m.number })),
  });
  committee.status = 'active';
  committee.draw.drawnAt = daysAgo(drawnDaysAgo);
  committee.rounds = order.map((recipient, index) => ({
    recipient: committee.members.find((m) => String(m.user) === recipient).user,
    dueDate: dueDateOf(committee.startDate, index + 1),
  }));
}

function payment(world, committee, round, user, changes = {}) {
  const { dueDate } = committee.rounds[round - 1];
  return {
    committee: committee._id,
    round,
    member: user._id,
    status: 'confirmed',
    amount: committee.amount,
    method: ['easypaisa', 'bank', 'cash', 'jazzcash'][(round + user.name.length) % 4],
    paidOn: dueDate,
    onTime: true,
    decidedAt: new Date(`${dueDate}T12:00:00Z`),
    expiresAt: world.expiresAt,
    ...changes,
  };
}

function finishRound(world, committee, number, people, late = []) {
  const round = committee.rounds[number - 1];
  const at = new Date(`${round.dueDate}T15:00:00Z`);
  Object.assign(round, { handedOverAt: at, method: 'bank', missing: 0, receivedAt: at });
  return people.map((user) => payment(world, committee, number, user, late.includes(user) ? { onTime: false } : {}));
}

const line = (world, committee, type, actor, daysBack, extra = {}) => ({
  committee: committee._id, type, actor: actor.name, at: daysAgo(daysBack), expiresAt: world.expiresAt, ...extra,
});

async function officeCommittee(world) {
  const people = world.people.slice(0, 8);
  const [ayesha, , sana, usman, hira, zain, nadia, farhan] = people;
  // The fourth month is due in five days.
  const startDate = addMonths(dateInPakistan(new Date(Date.now() + 5 * DAY)), -3);
  const committee = committeeOf(world, {
    name: 'Office committee', amount: 10000, seats: 8, startDate, people, ageInDays: 100,
  });
  await draw(committee, 95);
  const thisMonth = { paidOn: dateInPakistan(daysAgo(1)), decidedAt: daysAgo(0) };
  const payments = [
    ...finishRound(world, committee, 1, people),
    ...finishRound(world, committee, 2, people, [zain]),
    ...finishRound(world, committee, 3, people),
    payment(world, committee, 4, ayesha, { ...thisMonth, method: 'cash', recordedByOrganizer: true }),
    ...[sana, nadia].map((user) => payment(world, committee, 4, user, thisMonth)),
    ...[usman, hira].map((user) => payment(world, committee, 4, user, {
      ...thisMonth, status: 'submitted', decidedAt: null, note: 'Sent this morning',
    })),
    payment(world, committee, 4, farhan, {
      ...thisMonth, status: 'rejected', reason: 'I can only see Rs 9,000 in the account',
    }),
  ];
  const history = [
    line(world, committee, 'created', ayesha, 100),
    line(world, committee, 'sealed', ayesha, 96),
    line(world, committee, 'drawn', ayesha, 95),
    line(world, committee, 'payment_confirmed', ayesha, 1, { subject: sana.name, round: 4 }),
    line(world, committee, 'payment_submitted', usman, 0.4, { round: 4 }),
    line(world, committee, 'payment_submitted', hira, 0.3, { round: 4 }),
    line(world, committee, 'payment_rejected', ayesha, 0.2, { subject: farhan.name, round: 4 }),
  ];
  return { committee, payments, history };
}

// Everyone has added a number except the visitor, so the next step is theirs.
async function familyCommittee(world, visitor) {
  const people = [0, 1, 2, 6, 8, 9].map((i) => world.people[i]);
  const committee = committeeOf(world, {
    name: 'Family committee', amount: 5000, seats: 6, people, ageInDays: 6,
    startDate: dateInPakistan(new Date(Date.now() + 12 * DAY)),
  });
  await seal(committee, 0.5);
  committee.members.find((m) => m.user === visitor._id).number = null;
  const history = [
    line(world, committee, 'created', people[0], 6),
    line(world, committee, 'sealed', people[0], 0.5),
    ...people.filter((p) => p !== visitor).map((p, i) => line(world, committee, 'number_given', p, 0.4 - i / 20)),
  ];
  return { committee, payments: [], history };
}

function streetCommittee(world) {
  const people = world.people.slice(0, 5);
  const committee = committeeOf(world, {
    name: 'Street 7 committee', amount: 2000, seats: 10, people, waiting: world.people.slice(5, 7), ageInDays: 2,
    startDate: dateInPakistan(new Date(Date.now() + 25 * DAY)),
  });
  const history = [
    line(world, committee, 'created', people[0], 2),
    ...people.slice(1).map((p, i) => line(world, committee, 'joined', people[0], 1.5 - i / 5, { subject: p.name })),
  ];
  return { committee, payments: [], history };
}

// Each visitor gets a private copy of a small made-up world, which deletes itself after a day.
export async function startDemo(role, language) {
  const group = randomBytes(8).toString('hex');
  const expiresAt = new Date(Date.now() + DEMO_MS);
  const people = PEOPLE.map((name) => ({
    _id: new mongoose.Types.ObjectId(),
    name,
    email: `${name.split(' ')[0].toLowerCase()}.${group}@demo.invalid`,
    language,
    demoGroup: group,
    expiresAt,
  }));
  const world = { group, expiresAt, people };
  const visitor = people[STARTING_PERSON[role]];

  const parts = [await officeCommittee(world), await familyCommittee(world, visitor), streetCommittee(world)];
  await User.insertMany(people);
  await Promise.all([
    Committee.insertMany(parts.map((p) => p.committee)),
    Payment.insertMany(parts.flatMap((p) => p.payments)),
    Activity.insertMany(parts.flatMap((p) => p.history)),
  ]);
  return visitor;
}

export async function demoPeople(user) {
  check(user.demoGroup, 'NOT_FOUND');
  const people = await User.find({ demoGroup: user.demoGroup }).sort({ _id: 1 }).select('name').lean();
  return people.map((p) => ({ id: String(p._id), name: p.name }));
}

export async function demoPerson(user, personId) {
  check(user.demoGroup, 'NOT_FOUND');
  const person = await User.findOne({ _id: personId, demoGroup: user.demoGroup }).lean();
  check(person, 'NOT_FOUND');
  return person;
}
