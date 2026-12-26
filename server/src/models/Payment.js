import mongoose from 'mongoose';
import { METHODS } from '../domain/limits.js';
import { expiresAt } from './fields.js';

const { ObjectId } = mongoose.Schema.Types;

const paymentSchema = new mongoose.Schema({
  committee: { type: ObjectId, ref: 'Committee', required: true },
  round: { type: Number, required: true },
  member: { type: ObjectId, ref: 'User', required: true, index: true },
  status: { type: String, enum: ['submitted', 'confirmed', 'rejected'], required: true },
  amount: { type: Number, required: true },
  method: { type: String, enum: METHODS, required: true },
  note: { type: String, default: '' },
  paidOn: { type: String, required: true },
  onTime: { type: Boolean, required: true },
  proof: { type: ObjectId, ref: 'Proof', default: null },
  recordedByOrganizer: { type: Boolean, default: false },
  reason: { type: String, default: '' },
  decidedAt: { type: Date, default: null },
  expiresAt,
}, { timestamps: true });

// A member can never have two payments for one month, even if two requests arrive together.
paymentSchema.index({ committee: 1, round: 1, member: 1 }, { unique: true });

export const Payment = mongoose.model('Payment', paymentSchema);
