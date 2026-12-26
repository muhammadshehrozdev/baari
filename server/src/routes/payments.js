import { Router } from 'express';
import { parse, parseId, schemas } from '../lib/validate.js';
import { requireUser } from '../middleware/guards.js';
import { decidePayment, getProof } from '../services/payments.js';

export const paymentRoutes = Router();
paymentRoutes.use(requireUser);
paymentRoutes.param('id', (req, _res, next, value) => { parseId(value); next(); });

paymentRoutes.post('/:id/confirm', async (req, res) => {
  await decidePayment(req.params.id, req.user, { status: 'confirmed' });
  res.status(204).end();
});

paymentRoutes.post('/:id/reject', async (req, res) => {
  const { reason } = parse(schemas.rejection, req.body);
  await decidePayment(req.params.id, req.user, { status: 'rejected', reason });
  res.status(204).end();
});

paymentRoutes.get('/:id/photo', async (req, res) => {
  const image = await getProof(req.params.id, req.user);
  res.set({ 'Content-Type': 'image/jpeg', 'Content-Disposition': 'inline' }).send(image);
});
