import { Router } from 'express';
import { check } from '../lib/errors.js';
import { parse, schemas } from '../lib/validate.js';
import { clearSession, sessionCookie, setSession } from '../middleware/cookie.js';
import { requireUser } from '../middleware/guards.js';
import { countTry, limitTries, takeBackTry } from '../middleware/rateLimit.js';
import { accountView, changePassword, login, register, updateAccount } from '../services/accounts.js';
import { endAllSessions, endSession, startSession } from '../services/sessions.js';

const MINUTE = 60 * 1000;
const LOGIN_WINDOW = 15 * MINUTE;
export const authRoutes = Router();

authRoutes.get('/me', (req, res) => res.json({ user: accountView(req.user) }));

// Phone networks put many people behind one address, so this limit is generous.
authRoutes.post('/register', limitTries('register', 60, 60 * MINUTE), async (req, res) => {
  const user = await register(parse(schemas.register, req.body));
  setSession(res, await startSession(user));
  res.status(201).json({ user: accountView(user) });
});

authRoutes.post('/login', async (req, res) => {
  const input = parse(schemas.login, req.body);
  // Guesses at one account from one place, at many accounts from one place, and at one account from
  // many places. The last is wide, because it also stops the owner while somebody else is guessing.
  const limits = [[`login:${input.email}:${req.ip}`, 10], [`login:${req.ip}`, 60], [`login:${input.email}`, 100]];
  // Counted before the password is checked, or guesses that arrive together would all get through.
  const counts = await Promise.all(limits.map(([key]) => countTry(key, LOGIN_WINDOW)));
  check(counts.every((count, index) => count <= limits[index][1]), 'TOO_MANY_TRIES');
  const user = await login(input);
  // The right password was not a guess.
  await Promise.all(limits.map(([key]) => takeBackTry(key, LOGIN_WINDOW)));
  setSession(res, await startSession(user));
  res.json({ user: accountView(user) });
});

authRoutes.post('/logout', async (req, res) => {
  await endSession(req.cookies[sessionCookie.name]);
  clearSession(res);
  res.status(204).end();
});

authRoutes.patch('/me', requireUser, async (req, res) => {
  const user = await updateAccount(req.user, parse(schemas.account, req.body));
  res.json({ user: accountView(user) });
});

authRoutes.post('/password', requireUser, limitTries('password', 10, LOGIN_WINDOW), async (req, res) => {
  await changePassword(req.user, parse(schemas.password, req.body));
  // Every other device is logged out.
  await endAllSessions(req.user._id);
  setSession(res, await startSession(req.user));
  res.status(204).end();
});
