import { Router } from 'express';
import multer from 'multer';
import { parse, parseId, schemas } from '../lib/validate.js';
import { requireUser } from '../middleware/guards.js';
import { limitTries } from '../middleware/rateLimit.js';
import { historyOf } from '../services/activity.js';
import * as committees from '../services/committees.js';
import * as payments from '../services/payments.js';

const HOUR = 60 * 60 * 1000;
const photo = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 4 * 1024 * 1024, files: 1, fields: 5, fieldSize: 2000 },
}).single('photo');

export const committeeRoutes = Router();
committeeRoutes.use(requireUser);
committeeRoutes.param('id', (req, _res, next, value) => { parseId(value); next(); });

const done = (res) => res.status(204).end();
const roundOf = (req) => parse(schemas.round, req.params.round);

committeeRoutes.get('/', async (req, res) => res.json(await committees.listCommittees(req.user)));

committeeRoutes.post('/', limitTries('create', 30, HOUR), async (req, res) => {
  const committee = await committees.createCommittee(req.user, parse(schemas.committee, req.body));
  res.status(201).json({ id: String(committee._id) });
});

committeeRoutes.get('/:id', async (req, res) => {
  res.json({ committee: await committees.getCommittee(req.params.id, req.user) });
});

committeeRoutes.patch('/:id', async (req, res) => {
  await committees.updateCommittee(req.params.id, req.user, parse(schemas.plan, req.body));
  done(res);
});

committeeRoutes.delete('/:id', async (req, res) => {
  await committees.deleteCommittee(req.params.id, req.user);
  done(res);
});

committeeRoutes.get('/:id/activity', async (req, res) => {
  const { committee } = await committees.findCommittee(req.params.id, req.user);
  res.json({ activity: await historyOf(committee._id) });
});

committeeRoutes.post('/:id/invite', async (req, res) => {
  res.json({ inviteCode: await committees.newInvite(req.params.id, req.user) });
});

committeeRoutes.post('/:id/members/:memberId', async (req, res) => {
  await committees.approveMember(req.params.id, req.user, parseId(req.params.memberId));
  done(res);
});

committeeRoutes.delete('/:id/members/:memberId', async (req, res) => {
  await committees.removeMember(req.params.id, req.user, parseId(req.params.memberId));
  done(res);
});

// The draw

committeeRoutes.post('/:id/seal', async (req, res) => {
  await committees.sealCommittee(req.params.id, req.user);
  done(res);
});

committeeRoutes.delete('/:id/seal', async (req, res) => {
  await committees.unsealCommittee(req.params.id, req.user);
  done(res);
});

committeeRoutes.put('/:id/number', async (req, res) => {
  await committees.giveNumber(req.params.id, req.user, parse(schemas.number, req.body).number);
  done(res);
});

committeeRoutes.post('/:id/draw', async (req, res) => {
  await committees.runDraw(req.params.id, req.user);
  done(res);
});

committeeRoutes.get('/:id/draw', async (req, res) => {
  res.json({ record: await committees.drawRecord(req.params.id, req.user) });
});

// Payments and the pot

committeeRoutes.post('/:id/payments', limitTries('pay', 60, HOUR), photo, async (req, res) => {
  await payments.submitPayment(req.params.id, req.user, parse(schemas.payment, req.body), req.file?.buffer);
  done(res);
});

committeeRoutes.post('/:id/payments/record', async (req, res) => {
  await payments.recordPayment(req.params.id, req.user, parse(schemas.recordedPayment, req.body));
  done(res);
});

committeeRoutes.post('/:id/rounds/:round/hand-over', async (req, res) => {
  await payments.handOverPot(req.params.id, req.user, roundOf(req), parse(schemas.handOver, req.body));
  done(res);
});

committeeRoutes.delete('/:id/rounds/:round/hand-over', async (req, res) => {
  await payments.undoHandOver(req.params.id, req.user, roundOf(req));
  done(res);
});

committeeRoutes.post('/:id/rounds/:round/received', async (req, res) => {
  await payments.confirmReceived(req.params.id, req.user, roundOf(req));
  done(res);
});
