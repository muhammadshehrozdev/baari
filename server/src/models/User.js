import mongoose from 'mongoose';
import { expiresAt } from './fields.js';

const userSchema = new mongoose.Schema({
  name: { type: String, required: true },
  email: { type: String, required: true, unique: true },
  passwordHash: { type: String, select: false },
  language: { type: String, enum: ['en', 'ur'], default: 'en' },
  // Demo visitors only: the private group of made-up people they can switch between.
  demoGroup: { type: String, index: true, sparse: true },
  expiresAt,
}, { timestamps: true });

export const User = mongoose.model('User', userSchema);
