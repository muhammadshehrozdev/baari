import mongoose from 'mongoose';
import { expiresAt } from './fields.js';

const rateLimitSchema = new mongoose.Schema({
  _id: String,
  count: { type: Number, default: 0 },
  expiresAt,
});

export const RateLimit = mongoose.model('RateLimit', rateLimitSchema);
