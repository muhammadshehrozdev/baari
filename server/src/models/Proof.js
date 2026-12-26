import mongoose from 'mongoose';
import { expiresAt } from './fields.js';

const proofSchema = new mongoose.Schema({
  image: { type: Buffer, required: true },
  expiresAt,
}, { timestamps: true });

export const Proof = mongoose.model('Proof', proofSchema);
