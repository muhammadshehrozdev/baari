import { NUMBER_WAIT_MS } from './limits.js';

const same = (a, b) => String(a) === String(b);

export function roleOf(committee, userId) {
  const membership = committee.members.find((m) => same(m.user, userId));
  return {
    organizer: same(committee.organizer, userId),
    member: membership?.status === 'approved',
    waiting: membership?.status === 'requested',
  };
}

export const approvedMembers = (committee) => committee.members.filter((m) => m.status === 'approved');

// The month being collected: the first one whose pot has not been handed over.
export function currentRoundOf(committee) {
  const index = committee.rounds.findIndex((r) => !r.handedOverAt);
  return index === -1 ? committee.rounds.length : index + 1;
}

function paymentView(payment, { viewerId, organizer }) {
  // Everyone sees who has paid. The photo, the note and the reason stay between payer and organizer.
  const isPrivateToViewer = organizer || same(payment.member, viewerId);
  return {
    id: String(payment._id),
    status: payment.status,
    method: payment.method,
    paidOn: payment.paidOn,
    onTime: payment.onTime,
    recordedByOrganizer: payment.recordedByOrganizer,
    ...(isPrivateToViewer && { hasProof: Boolean(payment.proof), note: payment.note, reason: payment.reason }),
  };
}

function roundViews(committee, payments, viewer, today) {
  const current = currentRoundOf(committee);
  return committee.rounds.map((round, index) => {
    const number = index + 1;
    const own = payments.filter((p) => p.round === number);
    const paid = Object.fromEntries(own.map((p) => [String(p.member), paymentView(p, viewer)]));
    let state = number === current ? 'collecting' : 'upcoming';
    if (round.handedOverAt) state = round.receivedAt ? 'done' : 'handed_over';
    return {
      round: number,
      recipientId: String(round.recipient),
      dueDate: round.dueDate,
      overdue: today > round.dueDate,
      state,
      method: round.method,
      note: round.note,
      missing: round.missing,
      handedOverAt: round.handedOverAt,
      receivedAt: round.receivedAt,
      confirmed: own.filter((p) => p.status === 'confirmed').length,
      payments: paid,
    };
  });
}

function drawView(committee, viewerId) {
  const { seal, sealedAt, drawnAt } = committee.draw;
  if (!seal) return null;
  const mine = committee.members.find((m) => same(m.user, viewerId));
  // The secret and the numbers of others are left out on purpose. They are published only by
  // drawRecord(), after the draw.
  return {
    seal,
    sealedAt,
    drawnAt,
    myNumber: mine?.number ?? null,
    openWithoutAllAt: new Date(sealedAt.getTime() + NUMBER_WAIT_MS),
  };
}

// What one person may see of a committee. Nothing reaches the browser unless it is listed here.
export function committeeView({ committee, viewerId, names, payments = [], records = new Map(), today }) {
  const role = roleOf(committee, viewerId);
  const nameOf = (id) => names.get(String(id)) ?? '?';
  const turnOf = (id) => {
    const index = committee.rounds.findIndex((r) => same(r.recipient, id));
    return index === -1 ? null : index + 1;
  };

  return {
    id: String(committee._id),
    name: committee.name,
    status: committee.status,
    amount: committee.amount,
    seats: committee.seats,
    pot: committee.amount * committee.seats,
    startDate: committee.startDate,
    today,
    viewerId: String(viewerId),
    role: { organizer: role.organizer, member: role.member },
    organizer: { id: String(committee.organizer), name: nameOf(committee.organizer) },
    members: approvedMembers(committee).map((m) => ({
      id: String(m.user),
      name: nameOf(m.user),
      gaveNumber: m.number !== null,
      turn: turnOf(m.user),
    })),
    ...(role.organizer && {
      inviteCode: committee.inviteCode,
      requests: committee.members.filter((m) => m.status === 'requested').map((m) => ({
        id: String(m.user),
        name: nameOf(m.user),
        since: m.since,
        record: records.get(String(m.user)) ?? { onTime: 0, late: 0 },
      })),
    }),
    draw: drawView(committee, viewerId),
    currentRound: committee.rounds.length ? currentRoundOf(committee) : null,
    rounds: roundViews(committee, payments, { viewerId, organizer: role.organizer }, today),
  };
}
