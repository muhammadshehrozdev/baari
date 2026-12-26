// The draw. This one file runs on the server, in the browser and in scripts/verify-draw.js,
// so a member checks the result with exactly the rules that produced it.
//
//   1. seal    Before anyone picks a number, the server makes a random secret and publishes
//              only its fingerprint. It can no longer change the secret or the member list.
//   2. numbers Every member adds a number, which the secret was chosen without knowing.
//   3. draw    Secret and numbers together decide the order. The secret is then published.

export const DRAW_VERSION = 'baari-draw-v1';
export const MAX_NUMBER = 999999;

const ID = /^[A-Za-z0-9_-]{1,64}$/;
const HEX_64 = /^[0-9a-f]{64}$/;

export async function sha256Hex(text) {
  const digest = await globalThis.crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, '0')).join('');
}

const byId = (a, b) => (a < b ? -1 : Number(a > b));

export function sealOf({ committeeId, memberIds, secret }) {
  const members = [...memberIds].sort(byId).join(',');
  return sha256Hex(`${DRAW_VERSION}|seal|${committeeId}|${members}|${secret}`);
}

// A whole number from 0 to bound - 1 where every value is equally likely. Taking a 32-bit value
// modulo the bound alone would favour small numbers slightly, so values past the last full
// multiple are skipped.
async function* randomNumbers(seed) {
  for (let counter = 0; ; counter += 1) {
    yield Number.parseInt((await sha256Hex(`${seed}:${counter}`)).slice(0, 8), 16);
  }
}

async function pickBelow(bound, numbers) {
  const limit = Math.floor(2 ** 32 / bound) * bound;
  for (;;) {
    const { value } = await numbers.next();
    if (value < limit) return value % bound;
  }
}

export async function drawOrder({ committeeId, secret, entries }) {
  const sorted = [...entries].sort((a, b) => byId(a.memberId, b.memberId));
  const numbers = sorted.map((e) => `${e.memberId}:${e.number ?? '-'}`).join(',');
  const seed = await sha256Hex(`${DRAW_VERSION}|draw|${committeeId}|${secret}|${numbers}`);
  const random = randomNumbers(seed);

  // Fisher-Yates shuffle.
  const order = sorted.map((e) => e.memberId);
  for (let last = order.length - 1; last > 0; last -= 1) {
    const pick = await pickBelow(last + 1, random);
    [order[last], order[pick]] = [order[pick], order[last]];
  }
  return order;
}

export async function verifyDraw(record) {
  const { committeeId, secret, entries, order } = record;
  const memberIds = entries.map((e) => e.memberId);
  const expectedOrder = await drawOrder({ committeeId, secret, entries });
  const checks = {
    seal: (await sealOf({ committeeId, memberIds, secret })) === record.seal,
    members: [...order].sort(byId).join() === [...memberIds].sort(byId).join(),
    order: order.join() === expectedOrder.join(),
  };
  return { ok: checks.seal && checks.members && checks.order, checks, expectedOrder };
}

function isDrawRecord(record) {
  if (!record || record.version !== DRAW_VERSION) return false;
  const { committeeId, seal, secret, entries, order } = record;
  if (!ID.test(committeeId) || !HEX_64.test(seal) || !HEX_64.test(secret)) return false;
  if (!Array.isArray(entries) || entries.length < 2 || entries.length > 100) return false;
  const entriesOk = entries.every((e) => e && ID.test(e.memberId)
    && (e.number === null || (Number.isInteger(e.number) && e.number >= 0 && e.number <= MAX_NUMBER)));
  if (!entriesOk || new Set(entries.map((e) => e.memberId)).size !== entries.length) return false;
  return Array.isArray(order) && order.length <= 100 && order.every((id) => ID.test(id));
}

// Reads the text of a downloaded draw record. Throws NOT_A_DRAW_RECORD for anything else.
export function readDrawRecord(text) {
  let record;
  try {
    record = JSON.parse(text);
  } catch {
    record = null;
  }
  if (!isDrawRecord(record)) throw new Error('NOT_A_DRAW_RECORD');
  return record;
}
