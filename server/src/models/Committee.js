import mongoose from 'mongoose';
import { METHODS } from '../domain/limits.js';
import { expiresAt } from './fields.js';

const { ObjectId } = mongoose.Schema.Types;

const memberSchema = new mongoose.Schema({
  user: { type: ObjectId, ref: 'User', required: true },
  status: { type: String, enum: ['requested', 'approved'], required: true },
  since: { type: Date, required: true },
  number: { type: Number, default: null },
}, { _id: false });

const roundSchema = new mongoose.Schema({
  recipient: { type: ObjectId, ref: 'User', required: true },
  dueDate: { type: String, required: true },
  handedOverAt: { type: Date, default: null },
  method: { type: String, enum: [...METHODS, null], default: null },
  note: { type: String, default: '' },
  // Shares that had not been confirmed when the organizer handed the pot over.
  missing: { type: Number, default: 0 },
  receivedAt: { type: Date, default: null },
}, { _id: false });

const committeeSchema = new mongoose.Schema({
  name: { type: String, required: true },
  organizer: { type: ObjectId, ref: 'User', required: true, index: true },
  amount: { type: Number, required: true },
  seats: { type: Number, required: true },
  startDate: { type: String, required: true },
  status: { type: String, enum: ['forming', 'sealed', 'active', 'completed'], default: 'forming' },
  inviteCode: { type: String, required: true, unique: true },
  members: [memberSchema],
  draw: {
    seal: { type: String, default: null },
    secret: { type: String, default: null, select: false },
    sealedAt: { type: Date, default: null },
    drawnAt: { type: Date, default: null },
  },
  rounds: [roundSchema],
  demoGroup: { type: String, default: null },
  expiresAt,
}, {
  timestamps: true,
  // A save fails when somebody else changed the committee after it was read. See changeCommittee().
  optimisticConcurrency: true,
});

committeeSchema.index({ 'members.user': 1 });

export const Committee = mongoose.model('Committee', committeeSchema);
