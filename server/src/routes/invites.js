import { Router } from 'express';
import { requireUser } from '../middleware/guards.js';
import { limitTries } from '../middleware/rateLimit.js';
import { getInvite, requestToJoin } from '../services/committees.js';

const HOUR = 60 * 60 * 1000;
export const inviteRoutes = Router();

inviteRoutes.get('/:code', limitTries('invite', 120, HOUR), async (req, res) => {
  res.json({ invite: await getInvite(req.params.code, req.user) });
});

inviteRoutes.post('/:code', requireUser, limitTries('join', 30, HOUR), async (req, res) => {
  await requestToJoin(req.params.code, req.user);
  res.status(204).end();
});
