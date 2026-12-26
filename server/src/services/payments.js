import mongoose from 'mongoose';
import { dateInPakistan } from '../domain/schedule.js';
import { approvedMembers, currentRoundOf } from '../domain/view.js';
import { check } from '../lib/errors.js';
import { cleanPhoto } from '../lib/photo.js';
import { anyOf } from '../lib/query.js';
import { Payment } from '../models/Payment.js';
import { Proof } from '../models/Proof.js';
import { User } from '../models/User.js';
import { log } from './activity.js';
import { changeCommittee, findCommittee } from './committees.js';

const same = (a, b) => String(a) === String(b);

const roundOf = (committee, number) => {
  check(committee.draw.drawnAt, 'NOT_ACTIVE');
  const round = committee.rounds[number - 1];
  check(round, 'NOT_FOUND');
  return round;
};

// Adds the payment, or replaces one the organizer sent back. The unique index in the database
// refuses a second payment for the same month.
async function savePayment(key, fields) {
  try {
    const sentBack = await Payment.findOneAndUpdate(
      { ...key, status: 'rejected' },
      { $set: { reason: '', decidedAt: null, note: '', proof: null, recordedByOrganizer: false, ...fields } },
    );
    if (!sentBack) await Payment.create({ ...key, ...fields });
    if (sentBack?.proof) await Proof.deleteOne({ _id: sentBack.proof });
  } catch (error) {
    if (fields.proof) await Proof.deleteOne({ _id: fields.proof });
    check(error.code !== 11000, 'ALREADY_PAID');
    throw error;
  }
}

export async function submitPayment(committeeId, user, { round: number, method, note }, photo) {
  const { committee, role } = await findCommittee(committeeId, user);
  check(role.member, 'NOT_FOUND');
  const round = roundOf(committee, number);
  const key = { committee: committee._id, round: number, member: user._id };
  check(!(await Payment.exists({ ...key, status: anyOf(['submitted', 'confirmed']) })), 'ALREADY_PAID');

  let proof = null;
  if (photo) {
    const image = await cleanPhoto(photo);
    proof = (await Proof.create({ image, expiresAt: committee.expiresAt }))._id;
  }
  const paidOn = dateInPakistan();
  await savePayment(key, {
    status: 'submitted',
    amount: committee.amount,
    method,
    note,
    paidOn,
    onTime: paidOn <= round.dueDate,
    proof,
    expiresAt: committee.expiresAt,
  });
  await log(committee, user, 'payment_submitted', { round: number });
}

// The organizer writes down money they were given directly, for example cash from a member who
// does not use the app.
export async function recordPayment(committeeId, user, { round: number, memberId, method, paidOn }) {
  const { committee, role } = await findCommittee(committeeId, user);
  check(role.organizer, 'ORGANIZER_ONLY');
  const round = roundOf(committee, number);
  check(approvedMembers(committee).some((m) => same(m.user, memberId)), 'NOT_FOUND');
  check(paidOn <= dateInPakistan(), 'INVALID_INPUT', { fields: ['paidOn'] });
  await savePayment({ committee: committee._id, round: number, member: new mongoose.Types.ObjectId(memberId) }, {
    status: 'confirmed',
    amount: committee.amount,
    method,
    paidOn,
    onTime: paidOn <= round.dueDate,
    recordedByOrganizer: true,
    decidedAt: new Date(),
    expiresAt: committee.expiresAt,
  });
  const member = await User.findById(memberId).select('name').lean();
  await log(committee, user, 'payment_recorded', { subject: member.name, round: number });
}

async function findPayment(paymentId, user) {
  const payment = await Payment.findById(paymentId).lean();
  check(payment, 'NOT_FOUND');
  return { payment, ...(await findCommittee(payment.committee, user)) };
}

export async function decidePayment(paymentId, user, { status, reason = '' }) {
  const { payment, committee, role } = await findPayment(paymentId, user);
  check(role.organizer, 'ORGANIZER_ONLY');
  // A confirmed payment can still be corrected until the pot has been handed over.
  const from = ['submitted'];
  if (status === 'rejected' && !committee.rounds[payment.round - 1].handedOverAt) from.push('confirmed');
  const updated = await Payment.findOneAndUpdate(
    { _id: payment._id, status: anyOf(from) },
    { $set: { status, reason, decidedAt: new Date() } },
  );
  check(updated, 'PAYMENT_ALREADY_DECIDED');
  const member = await User.findById(payment.member).select('name').lean();
  await log(committee, user, `payment_${status}`, { subject: member?.name ?? '?', round: payment.round });
}

export async function getProof(paymentId, user) {
  const { payment, role } = await findPayment(paymentId, user);
  check(role.organizer || same(payment.member, user._id), 'NOT_FOUND');
  const proof = payment.proof && await Proof.findById(payment.proof);
  check(proof, 'NOT_FOUND');
  return proof.image;
}

// The pot

export async function handOverPot(committeeId, user, number, { method, note, acceptMissing }) {
  const confirmed = await Payment.countDocuments({ committee: committeeId, round: number, status: 'confirmed' });
  const { committee, result: recipient } = await changeCommittee(committeeId, user, (c, role) => {
    check(role.organizer, 'ORGANIZER_ONLY');
    const round = roundOf(c, number);
    check(!round.handedOverAt, 'POT_HANDED_OVER');
    check(number === currentRoundOf(c), 'NOT_THIS_TURN');
    const missing = c.seats - confirmed;
    check(missing === 0 || acceptMissing, 'PAYMENTS_MISSING', { missing });
    const now = new Date();
    // An organizer who hands the pot to themselves has also received it.
    round.set({ handedOverAt: now, method, note, missing, receivedAt: same(round.recipient, user._id) ? now : null });
    if (c.rounds.every((r) => r.receivedAt)) c.status = 'completed';
    return round.recipient;
  });
  const { name } = await User.findById(recipient).select('name').lean();
  await log(committee, user, 'handed_over', { subject: name, round: number });
}

export async function undoHandOver(committeeId, user, number) {
  const { committee } = await changeCommittee(committeeId, user, (c, role) => {
    check(role.organizer, 'ORGANIZER_ONLY');
    const round = roundOf(c, number);
    const laterDone = c.rounds.slice(number).some((r) => r.handedOverAt);
    const confirmedByOther = round.receivedAt && !same(round.recipient, user._id);
    check(round.handedOverAt && !laterDone && !confirmedByOther && c.status === 'active', 'CANNOT_UNDO');
    round.set({ handedOverAt: null, receivedAt: null, method: null, note: '', missing: 0 });
  });
  await log(committee, user, 'hand_over_undone', { round: number });
}

export async function confirmReceived(committeeId, user, number) {
  const { committee } = await changeCommittee(committeeId, user, (c) => {
    const round = roundOf(c, number);
    check(same(round.recipient, user._id), 'NOT_YOUR_TURN');
    check(round.handedOverAt && !round.receivedAt, 'NOT_THIS_TURN');
    round.receivedAt = new Date();
    if (c.rounds.every((r) => r.receivedAt)) c.status = 'completed';
  });
  await log(committee, user, 'received', { round: number });
}
