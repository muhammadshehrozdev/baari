import { randomBytes } from 'node:crypto';
import { setTimeout } from 'node:timers/promises';
import { DRAW_VERSION, drawOrder, sealOf } from '../../../shared/draw.js';
import { MAX_COMMITTEES_PER_ORGANIZER, MAX_OPEN_REQUESTS, NUMBER_WAIT_MS } from '../domain/limits.js';
import { dateInPakistan, dueDateOf } from '../domain/schedule.js';
import { byImportance, todosFor } from '../domain/todo.js';
import { approvedMembers, committeeView, roleOf } from '../domain/view.js';
import { AppError, check } from '../lib/errors.js';
import { anyOf } from '../lib/query.js';
import { Activity } from '../models/Activity.js';
import { Committee } from '../models/Committee.js';
import { Payment } from '../models/Payment.js';
import { User } from '../models/User.js';
import { log } from './activity.js';

const SAVE_ATTEMPTS = 12;
const same = (a, b) => String(a) === String(b);
const newInviteCode = () => randomBytes(9).toString('base64url');

export async function findCommittee(id, user) {
  const committee = await Committee.findById(id).select('+draw.secret');
  check(committee, 'NOT_FOUND');
  const role = roleOf(committee, user._id);
  // Outsiders get the same answer as for a committee that does not exist.
  check(role.organizer || role.member, 'NOT_FOUND');
  return { committee, role };
}

// Loads a committee, changes it and saves it. If somebody else saved in between, the save fails
// and the change is checked again against the new state. That is what stops two approvals from
// filling one seat, or two clicks from running two draws. The work can run more than once, so it
// must only touch the committee it loads.
async function saveSafely(work) {
  for (let attempt = 1; attempt <= SAVE_ATTEMPTS; attempt += 1) {
    const { committee, result } = await work();
    try {
      await committee.save();
      return { committee, result };
    } catch (error) {
      if (error.name !== 'VersionError') throw error;
    }
    // A random pause, or everyone who collided would collide again.
    await setTimeout(Math.random() * 30 * attempt);
  }
  throw new AppError('CHANGED_MEANWHILE');
}

export const changeCommittee = (id, user, change) => saveSafely(async () => {
  const { committee, role } = await findCommittee(id, user);
  return { committee, result: await change(committee, role) };
});

const organizerChange = (id, user, change) => changeCommittee(id, user, (committee, role) => {
  check(role.organizer, 'ORGANIZER_ONLY');
  return change(committee);
});

async function namesOf(committees) {
  const ids = new Set(committees.flatMap((c) => [c.organizer, ...c.members.map((m) => m.user)]).map(String));
  const users = await User.find({ _id: anyOf([...ids]) }).select('name').lean();
  return new Map(users.map((u) => [String(u._id), u.name]));
}

const nameOf = async (userId) => (await User.findById(userId).select('name').lean())?.name ?? '?';

// How reliably people paid in all their committees so far, for an organizer deciding on a request.
async function paymentRecords(userIds) {
  if (!userIds.length) return new Map();
  const rows = await Payment.aggregate([
    { $match: { member: { $in: userIds }, status: 'confirmed' } },
    { $group: { _id: '$member', onTime: { $sum: { $cond: ['$onTime', 1, 0] } }, total: { $sum: 1 } } },
  ]);
  return new Map(rows.map((r) => [String(r._id), { onTime: r.onTime, late: r.total - r.onTime }]));
}

export async function getCommittee(id, user) {
  const { committee, role } = await findCommittee(id, user);
  const requested = role.organizer
    ? committee.members.filter((m) => m.status === 'requested').map((m) => m.user) : [];
  const [names, payments, records] = await Promise.all([
    namesOf([committee]),
    Payment.find({ committee: committee._id }).lean(),
    paymentRecords(requested),
  ]);
  return committeeView({ committee, viewerId: user._id, names, payments, records, today: dateInPakistan() });
}

export async function listCommittees(user) {
  const committees = await Committee
    .find({ $or: [{ organizer: user._id }, { 'members.user': user._id }] })
    .sort({ createdAt: -1 })
    .limit(100);
  const [names, payments] = await Promise.all([
    namesOf(committees),
    Payment.find({ committee: anyOf(committees.map((c) => c._id)) }).lean(),
  ]);
  const waiting = [];
  const views = [];
  for (const committee of committees) {
    const role = roleOf(committee, user._id);
    if (role.organizer || role.member) {
      const own = payments.filter((p) => same(p.committee, committee._id));
      views.push(committeeView({ committee, viewerId: user._id, names, payments: own, today: dateInPakistan() }));
    } else {
      waiting.push({ id: String(committee._id), name: committee.name, organizer: names.get(String(committee.organizer)) });
    }
  }
  return { committees: views, waiting, todos: views.flatMap((view) => todosFor(view)).sort(byImportance) };
}

export async function createCommittee(user, { name, amount, seats, startDate, joining }) {
  check(startDate >= dateInPakistan(), 'START_DATE_PASSED');
  const running = await Committee.countDocuments({ organizer: user._id });
  check(running < MAX_COMMITTEES_PER_ORGANIZER, 'TOO_MANY_COMMITTEES');
  const committee = await Committee.create({
    name,
    amount,
    seats,
    startDate,
    organizer: user._id,
    inviteCode: newInviteCode(),
    members: joining ? [{ user: user._id, status: 'approved', since: new Date() }] : [],
    demoGroup: user.demoGroup ?? null,
    expiresAt: user.expiresAt,
  });
  await log(committee, user, 'created');
  return committee;
}

export async function updateCommittee(id, user, { startDate, seats }) {
  const { committee } = await organizerChange(id, user, (c) => {
    check(c.status === 'forming', 'COMMITTEE_NOT_OPEN');
    check(startDate >= dateInPakistan(), 'START_DATE_PASSED');
    check(seats >= approvedMembers(c).length, 'SEATS_TOO_FEW');
    c.set({ startDate, seats });
  });
  await log(committee, user, 'plan_changed');
}

export async function deleteCommittee(id, user) {
  const { committee, role } = await findCommittee(id, user);
  check(role.organizer, 'ORGANIZER_ONLY');
  const { deletedCount } = await Committee.deleteOne({
    _id: committee._id, status: anyOf(['forming', 'sealed']),
  });
  check(deletedCount === 1, 'ALREADY_DRAWN');
  await Activity.deleteMany({ committee: committee._id });
}

// Joining

async function findInvite(code, user) {
  const committee = await Committee.findOne({ inviteCode: code });
  // Demo visitors and real people never meet.
  check(committee && committee.demoGroup === (user?.demoGroup ?? null), 'NOT_FOUND');
  return committee;
}

export async function getInvite(code, user) {
  const committee = await findInvite(code, user);
  const role = user ? roleOf(committee, user._id) : {};
  const joined = role.organizer || role.member;
  return {
    name: committee.name,
    amount: committee.amount,
    seats: committee.seats,
    pot: committee.amount * committee.seats,
    startDate: committee.startDate,
    organizer: await nameOf(committee.organizer),
    seatsLeft: committee.seats - approvedMembers(committee).length,
    open: committee.status === 'forming',
    waiting: Boolean(role.waiting),
    committeeId: joined ? String(committee._id) : null,
  };
}

export const requestToJoin = (code, user) => saveSafely(async () => {
  const committee = await findInvite(code, user);
  const role = roleOf(committee, user._id);
  check(!role.member && !role.waiting, 'ALREADY_JOINED');
  check(committee.status === 'forming', 'COMMITTEE_NOT_OPEN');
  check(approvedMembers(committee).length < committee.seats, 'COMMITTEE_FULL');
  const open = committee.members.filter((m) => m.status === 'requested').length;
  check(open < MAX_OPEN_REQUESTS, 'TOO_MANY_REQUESTS_TO_JOIN');
  // The organizer does not need their own permission.
  committee.members.push({
    user: user._id, status: role.organizer ? 'approved' : 'requested', since: new Date(),
  });
  return { committee };
});

export async function approveMember(id, user, memberId) {
  const { committee } = await organizerChange(id, user, (c) => {
    check(c.status === 'forming', 'COMMITTEE_NOT_OPEN');
    const member = c.members.find((m) => same(m.user, memberId) && m.status === 'requested');
    check(member, 'NOT_FOUND');
    check(approvedMembers(c).length < c.seats, 'COMMITTEE_FULL');
    member.status = 'approved';
    member.since = new Date();
  });
  await log(committee, user, 'joined', { subject: await nameOf(memberId) });
}

// The organizer turns down a request or removes a member; a member leaves by removing themselves.
export async function removeMember(id, user, memberId) {
  const { committee, result: wasMember } = await changeCommittee(id, user, (c, role) => {
    const leaving = same(memberId, user._id);
    check(role.organizer || leaving, 'ORGANIZER_ONLY');
    check(c.status === 'forming', 'COMMITTEE_NOT_OPEN');
    const index = c.members.findIndex((m) => same(m.user, memberId));
    check(index !== -1, 'NOT_FOUND');
    const approved = c.members[index].status === 'approved';
    c.members.splice(index, 1);
    return approved;
  });
  if (!wasMember) return;
  if (same(memberId, user._id)) await log(committee, user, 'left');
  else await log(committee, user, 'removed', { subject: await nameOf(memberId) });
}

export async function newInvite(id, user) {
  const { committee } = await organizerChange(id, user, (c) => {
    check(c.status === 'forming', 'COMMITTEE_NOT_OPEN');
    c.inviteCode = newInviteCode();
  });
  return committee.inviteCode;
}

// The draw

export async function sealCommittee(id, user) {
  const { committee } = await organizerChange(id, user, async (c) => {
    check(c.status === 'forming', 'COMMITTEE_NOT_OPEN');
    const members = approvedMembers(c);
    check(members.length === c.seats, 'SEATS_NOT_FULL');
    check(c.startDate >= dateInPakistan(), 'START_DATE_PASSED');
    const secret = randomBytes(32).toString('hex');
    const seal = await sealOf({
      committeeId: String(c._id), memberIds: members.map((m) => String(m.user)), secret,
    });
    // Open requests end here: the member list is part of the seal.
    c.members = members.map((m) => ({ user: m.user, status: m.status, since: m.since, number: null }));
    c.draw = { seal, secret, sealedAt: new Date(), drawnAt: null };
    c.status = 'sealed';
  });
  await log(committee, user, 'sealed');
}

export async function unsealCommittee(id, user) {
  const { committee } = await organizerChange(id, user, (c) => {
    check(c.status === 'sealed', c.draw.drawnAt ? 'ALREADY_DRAWN' : 'NOT_SEALED');
    c.members.forEach((m) => { m.number = null; });
    c.draw = { seal: null, secret: null, sealedAt: null, drawnAt: null };
    c.status = 'forming';
  });
  await log(committee, user, 'unsealed');
}

export async function giveNumber(id, user, number) {
  const { committee, result: first } = await changeCommittee(id, user, (c, role) => {
    check(role.member, 'NOT_FOUND');
    check(c.status === 'sealed', c.draw.drawnAt ? 'ALREADY_DRAWN' : 'NOT_SEALED');
    const member = c.members.find((m) => same(m.user, user._id));
    const isFirst = member.number === null;
    member.number = number;
    return isFirst;
  });
  if (first) await log(committee, user, 'number_given');
}

const drawInput = (committee) => ({
  committeeId: String(committee._id),
  secret: committee.draw.secret,
  entries: approvedMembers(committee).map((m) => ({ memberId: String(m.user), number: m.number })),
});

export async function runDraw(id, user) {
  const { committee } = await organizerChange(id, user, async (c) => {
    check(c.status === 'sealed', c.draw.drawnAt ? 'ALREADY_DRAWN' : 'NOT_SEALED');
    const everyoneIn = approvedMembers(c).every((m) => m.number !== null);
    const waitedEnough = Date.now() >= c.draw.sealedAt.getTime() + NUMBER_WAIT_MS;
    check(everyoneIn || waitedEnough, 'NUMBERS_MISSING');
    const order = await drawOrder(drawInput(c));
    c.rounds = order.map((recipient, index) => ({ recipient, dueDate: dueDateOf(c.startDate, index + 1) }));
    c.draw.drawnAt = new Date();
    c.status = 'active';
  });
  await log(committee, user, 'drawn');
}

// Everything needed to repeat the draw. Available to every member, only after the draw.
export async function drawRecord(id, user) {
  const { committee } = await findCommittee(id, user);
  check(committee.draw.drawnAt, 'DRAW_NOT_DONE');
  const names = await namesOf([committee]);
  const { committeeId, secret, entries } = drawInput(committee);
  return {
    version: DRAW_VERSION,
    committeeId,
    committeeName: committee.name,
    sealedAt: committee.draw.sealedAt,
    drawnAt: committee.draw.drawnAt,
    seal: committee.draw.seal,
    secret,
    entries: entries.map((e) => ({ ...e, name: names.get(e.memberId) ?? '?' })),
    order: committee.rounds.map((r) => String(r.recipient)),
  };
}
