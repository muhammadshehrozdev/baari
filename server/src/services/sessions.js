import { createHash, randomBytes } from 'node:crypto';
import { SESSION_MS } from '../domain/limits.js';
import { Session } from '../models/Session.js';
import { User } from '../models/User.js';

const fingerprint = (token) => createHash('sha256').update(token).digest('hex');

export async function startSession(user) {
  const token = randomBytes(32).toString('base64url');
  const end = user.expiresAt ?? new Date(Date.now() + SESSION_MS);
  await Session.create({ _id: fingerprint(token), user: user._id, expiresAt: end });
  return token;
}

export async function userOfSession(token) {
  if (typeof token !== 'string' || !token) return null;
  const session = await Session.findById(fingerprint(token)).lean();
  // MongoDB removes expired documents about once a minute, so check the time as well.
  if (!session || session.expiresAt <= new Date()) return null;
  const user = await User.findById(session.user).lean();
  return user && (!user.expiresAt || user.expiresAt > new Date()) ? user : null;
}

export const endSession = (token) => Session.deleteOne({ _id: fingerprint(String(token)) });

export const endAllSessions = (userId) => Session.deleteMany({ user: userId });
