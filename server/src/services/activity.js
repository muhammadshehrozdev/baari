import { Activity } from '../models/Activity.js';

// One line in the committee's history, which every member can read.
export const log = (committee, actor, type, { subject = '', round = null } = {}) => Activity.create({
  committee: committee._id, type, actor: actor.name, subject, round, expiresAt: committee.expiresAt,
});

export async function historyOf(committeeId) {
  const lines = await Activity.find({ committee: committeeId }).sort({ at: -1, _id: -1 }).limit(100).lean();
  return lines.map(({ _id, type, actor, subject, round, at }) => ({
    id: String(_id), type, actor, subject, round, at,
  }));
}
