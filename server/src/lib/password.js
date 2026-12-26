import { randomBytes, scrypt as scryptCallback, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';

const scrypt = promisify(scryptCallback);
const COST = { N: 2 ** 15, r: 8, p: 3, maxmem: 64 * 1024 * 1024 };
const KEY_BYTES = 32;

export async function hashPassword(password) {
  const salt = randomBytes(16);
  const key = await scrypt(password.normalize('NFKC'), salt, KEY_BYTES, COST);
  return `${salt.toString('base64')}.${key.toString('base64')}`;
}

// Used when the email is unknown, so that answer takes as long as a wrong password does.
const unknownUserHash = hashPassword(randomBytes(16).toString('hex'));

export async function passwordMatches(password, storedHash) {
  const [salt, key] = (storedHash ?? await unknownUserHash).split('.').map((part) => Buffer.from(part, 'base64'));
  const candidate = await scrypt(password.normalize('NFKC'), salt, KEY_BYTES, COST);
  return timingSafeEqual(candidate, key) && Boolean(storedHash);
}
