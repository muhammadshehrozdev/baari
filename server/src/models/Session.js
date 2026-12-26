import mongoose from 'mongoose';
import { expiresAt } from './fields.js';

const { ObjectId } = mongoose.Schema.Types;

const sessionSchema = new mongoose.Schema({
  // SHA-256 of the token in the cookie, so a leaked database cannot be used to log in.
  _id: String,
  user: { type: ObjectId, ref: 'User', required: true, index: true },
  expiresAt,
});

export const Session = mongoose.model('Session', sessionSchema);
