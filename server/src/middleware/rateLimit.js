import { AppError } from '../lib/errors.js';
import { RateLimit } from '../models/RateLimit.js';

// Counts live in the database because serverless functions do not share memory.
const windowId = (key, windowMs) => `${key}:${Math.floor(Date.now() / windowMs)}`;

export async function countTry(key, windowMs) {
  const { count } = await RateLimit.findOneAndUpdate(
    { _id: windowId(key, windowMs) },
    { $inc: { count: 1 }, $setOnInsert: { expiresAt: new Date(Date.now() + windowMs) } },
    { upsert: true, returnDocument: 'after' },
  ).lean();
  return count;
}

export const takeBackTry = (key, windowMs) => RateLimit.updateOne({ _id: windowId(key, windowMs) }, { $inc: { count: -1 } });

// Limits a route per visitor address, or per account once somebody is logged in. A new demo costs
// nothing, so its people count as the address they come from.
export const limitTries = (name, limit, windowMs) => async (req, _res, next) => {
  const who = req.user && !req.user.demoGroup ? `user:${req.user._id}` : `ip:${req.ip}`;
  if (await countTry(`${name}:${who}`, windowMs) > limit) throw new AppError('TOO_MANY_TRIES');
  next();
};
