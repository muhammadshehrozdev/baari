import { Router } from 'express';
import { parse, schemas } from '../lib/validate.js';
import { setSession } from '../middleware/cookie.js';
import { requireUser } from '../middleware/guards.js';
import { limitTries } from '../middleware/rateLimit.js';
import { accountView } from '../services/accounts.js';
import { demoPeople, demoPerson, startDemo } from '../services/demo.js';
import { startSession } from '../services/sessions.js';

const HOUR = 60 * 60 * 1000;
export const demoRoutes = Router();

demoRoutes.post('/', limitTries('demo', 20, HOUR), async (req, res) => {
  const { role, language } = parse(schemas.demo, req.body);
  const user = await startDemo(role, language);
  setSession(res, await startSession(user));
  res.status(201).json({ user: accountView(user) });
});

demoRoutes.get('/people', requireUser, async (req, res) => {
  res.json({ people: await demoPeople(req.user) });
});

demoRoutes.post('/switch', requireUser, async (req, res) => {
  const user = await demoPerson(req.user, parse(schemas.demoSwitch, req.body).personId);
  setSession(res, await startSession(user));
  res.json({ user: accountView(user) });
});
