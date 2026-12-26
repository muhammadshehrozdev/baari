import { z } from 'zod';
import { MAX_NUMBER } from '../../../shared/draw.js';
import { AMOUNT, METHODS, SEATS } from '../domain/limits.js';
import { isDate } from '../domain/schedule.js';
import { AppError } from './errors.js';

export function parse(schema, input) {
  const result = schema.safeParse(input ?? {});
  if (result.success) return result.data;
  throw new AppError('INVALID_INPUT', { fields: [...new Set(result.error.issues.map((i) => String(i.path[0] ?? 'value')))] });
}

export function parseId(value) {
  if (!/^[0-9a-f]{24}$/.test(value)) throw new AppError('NOT_FOUND');
  return value;
}

const text = (max) => z.string().trim().max(max);
const name = text(60).min(2);
const password = z.string().min(8).max(128);
const language = z.enum(['en', 'ur']);
const date = z.string().refine(isDate);
const id = z.string().regex(/^[0-9a-f]{24}$/);
const seats = z.number().int().min(SEATS.min).max(SEATS.max);
const round = z.coerce.number().int().min(1).max(SEATS.max);
const method = z.enum(METHODS);

export const schemas = {
  register: z.object({ name, email: z.email().max(200).toLowerCase(), password, language: language.default('en') }),
  login: z.object({ email: text(200).toLowerCase(), password: z.string().min(1).max(128) }),
  account: z.object({ name: name.optional(), language: language.optional() }),
  password: z.object({ current: z.string().min(1).max(128), next: password }),
  demo: z.object({ role: z.enum(['organizer', 'member']), language: language.default('en') }),
  demoSwitch: z.object({ personId: id }),
  committee: z.object({
    name,
    amount: z.number().int().min(AMOUNT.min).max(AMOUNT.max),
    seats,
    startDate: date,
    joining: z.boolean().default(true),
  }),
  plan: z.object({ startDate: date, seats }),
  number: z.object({ number: z.number().int().min(0).max(MAX_NUMBER) }),
  payment: z.object({ round, method, note: text(200).default('') }),
  recordedPayment: z.object({ round, memberId: id, method, paidOn: date }),
  rejection: z.object({ reason: text(200).min(3) }),
  round,
  handOver: z.object({ method, note: text(200).default(''), acceptMissing: z.boolean().default(false) }),
};
