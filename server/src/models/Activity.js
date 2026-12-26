import mongoose from 'mongoose';
import { expiresAt } from './fields.js';

const { ObjectId } = mongoose.Schema.Types;

const activitySchema = new mongoose.Schema({
  committee: { type: ObjectId, ref: 'Committee', required: true },
  type: { type: String, required: true },
  actor: { type: String, required: true },
  subject: { type: String, default: '' },
  round: { type: Number, default: null },
  at: { type: Date, default: Date.now },
  expiresAt,
});

activitySchema.index({ committee: 1, at: -1 });

export const Activity = mongoose.model('Activity', activitySchema);
