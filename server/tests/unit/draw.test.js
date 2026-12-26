import { describe, expect, it } from 'vitest';
import { execFile } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { drawOrder, readDrawRecord, sealOf, sha256Hex, verifyDraw } from '../../../shared/draw.js';

const committeeId = '65f000000000000000000001';
const secret = 'a'.repeat(64);
const entries = [
  { memberId: 'm3', number: 7 },
  { memberId: 'm1', number: 123456 },
  { memberId: 'm2', number: null },
  { memberId: 'm4', number: 0 },
];
const ids = entries.map((e) => e.memberId);

async function makeRecord(overrides = {}) {
  return {
    version: 'baari-draw-v1',
    committeeId,
    committeeName: 'Office committee',
    seal: await sealOf({ committeeId, memberIds: ids, secret }),
    secret,
    entries: entries.map((e) => ({ ...e, name: e.memberId.toUpperCase() })),
    order: await drawOrder({ committeeId, secret, entries }),
    ...overrides,
  };
}

describe('sha256Hex', () => {
  it('matches the Node implementation', async () => {
    expect(await sha256Hex('baari')).toBe(createHash('sha256').update('baari').digest('hex'));
  });
});

describe('sealOf', () => {
  it('does not depend on the order of the members', async () => {
    const a = await sealOf({ committeeId, memberIds: ids, secret });
    const b = await sealOf({ committeeId, memberIds: [...ids].reverse(), secret });
    expect(a).toBe(b);
    expect(a).toMatch(/^[0-9a-f]{64}$/);
  });

  it('changes when the secret, a member or the committee changes', async () => {
    const base = await sealOf({ committeeId, memberIds: ids, secret });
    expect(await sealOf({ committeeId, memberIds: ids, secret: 'b'.repeat(64) })).not.toBe(base);
    expect(await sealOf({ committeeId, memberIds: [...ids, 'm5'], secret })).not.toBe(base);
    expect(await sealOf({ committeeId: 'other', memberIds: ids, secret })).not.toBe(base);
  });
});

describe('drawOrder', () => {
  it('contains every member exactly once', async () => {
    const order = await drawOrder({ committeeId, secret, entries });
    expect([...order].sort()).toEqual([...ids].sort());
  });

  it('gives the same order again, however the entries are listed', async () => {
    const first = await drawOrder({ committeeId, secret, entries });
    const second = await drawOrder({ committeeId, secret, entries: [...entries].reverse() });
    expect(second).toEqual(first);
  });

  it('keeps its published result, so old draws can always be checked', async () => {
    expect(await drawOrder({ committeeId, secret, entries })).toMatchInlineSnapshot(`
      [
        "m4",
        "m1",
        "m3",
        "m2",
      ]
    `);
  });

  it('is changed by a single member number', async () => {
    const orders = new Set();
    for (let number = 0; number < 40; number += 1) {
      const changed = entries.map((e) => (e.memberId === 'm1' ? { ...e, number } : e));
      orders.add((await drawOrder({ committeeId, secret, entries: changed })).join());
    }
    expect(orders.size).toBeGreaterThan(10);
  });

  it('gives every member the same chance of every place', async () => {
    const members = ['a', 'b', 'c', 'd', 'e'];
    const runs = 5000;
    const counts = Object.fromEntries(members.map((m) => [m, Array(members.length).fill(0)]));
    for (let i = 0; i < runs; i += 1) {
      const order = await drawOrder({
        committeeId,
        secret: String(i),
        entries: members.map((memberId) => ({ memberId, number: 1 })),
      });
      order.forEach((m, place) => { counts[m][place] += 1; });
    }
    const expected = runs / members.length;
    const chiSquare = members.flatMap((m) => counts[m])
      .reduce((sum, seen) => sum + (seen - expected) ** 2 / expected, 0);
    // 16 degrees of freedom: a fair draw stays below 39.3 in 999 of 1000 cases.
    expect(chiSquare).toBeLessThan(39.3);
  });
});

describe('verifyDraw', () => {
  it('accepts an honest record', async () => {
    expect(await verifyDraw(await makeRecord())).toMatchObject({
      ok: true, checks: { seal: true, members: true, order: true },
    });
  });

  it('catches a swapped order', async () => {
    const record = await makeRecord();
    record.order = [record.order[1], record.order[0], ...record.order.slice(2)];
    expect(await verifyDraw(record)).toMatchObject({ ok: false, checks: { seal: true, members: true, order: false } });
  });

  it('catches a secret that was replaced after sealing', async () => {
    const other = 'c'.repeat(64);
    const record = await makeRecord({ secret: other, order: await drawOrder({ committeeId, secret: other, entries }) });
    expect(await verifyDraw(record)).toMatchObject({ ok: false, checks: { seal: false, order: true } });
  });

  it('catches a changed member number', async () => {
    const record = await makeRecord();
    record.entries[1].number = 5;
    record.entries[0].number = 9;
    expect((await verifyDraw(record)).ok).toBe(false);
  });

  it('catches a member who was added after sealing', async () => {
    const record = await makeRecord();
    record.entries.push({ memberId: 'm9', number: 3, name: 'Late' });
    record.order = await drawOrder({ committeeId, secret, entries: record.entries });
    expect(await verifyDraw(record)).toMatchObject({ ok: false, checks: { seal: false } });
  });

  it('catches a missing or repeated member in the order', async () => {
    const record = await makeRecord();
    record.order = [record.order[0], ...record.order.slice(0, -1)];
    expect(await verifyDraw(record)).toMatchObject({ ok: false, checks: { members: false } });
  });
});

describe('readDrawRecord', () => {
  it('reads a downloaded file', async () => {
    const record = await makeRecord();
    expect(readDrawRecord(JSON.stringify(record))).toMatchObject({ committeeId, secret });
  });

  it.each([
    ['text that is not JSON', 'hello'],
    ['another JSON file', '{"a":1}'],
    ['null', 'null'],
    ['a list', '[]'],
    ['a different version', { version: 'baari-draw-v9' }],
    ['a separator inside an id', { entries: [{ memberId: 'a:1,b', number: 1 }, { memberId: 'c', number: 1 }] }],
    ['a number out of range', { entries: [{ memberId: 'a', number: 1000000 }, { memberId: 'b', number: 1 }] }],
    ['a repeated member', { entries: [{ memberId: 'a', number: 1 }, { memberId: 'a', number: 1 }] }],
    ['an order that is not a list', { order: 'm1' }],
  ])('refuses %s', async (_name, change) => {
    const text = typeof change === 'string' ? change : JSON.stringify(await makeRecord(change));
    expect(() => readDrawRecord(text)).toThrow('NOT_A_DRAW_RECORD');
  });
});

describe('the command line checker', () => {
  const script = fileURLToPath(new URL('../../../scripts/verify-draw.js', import.meta.url));

  async function check(content) {
    const folder = await mkdtemp(join(tmpdir(), 'baari-'));
    const file = join(folder, 'record.json');
    if (content !== undefined) await writeFile(file, content);
    try {
      return await new Promise((resolve) => {
        execFile(process.execPath, [script, file], (error, stdout, stderr) => resolve({ code: error?.code ?? 0, stdout, stderr }));
      });
    } finally {
      await rm(folder, { recursive: true });
    }
  }

  it('accepts an honest record', async () => {
    const { code, stdout } = await check(JSON.stringify(await makeRecord()));
    expect(code).toBe(0);
    expect(stdout).toContain('This draw checks out.');
    expect(stdout).not.toContain('FAIL');
  });

  it('points at the part that was changed', async () => {
    const record = await makeRecord();
    record.order.reverse();
    const { code, stdout } = await check(JSON.stringify(record));
    expect(code).toBe(1);
    expect(stdout).toMatch(/FAIL {2}The secret and the numbers give exactly this order/);
    expect(stdout).toContain('This draw does not add up.');
  });

  it('explains a wrong or missing file', async () => {
    expect(await check('hello')).toMatchObject({ code: 2, stderr: 'This is not a draw record from Baari.\n' });
    expect((await check()).stderr).toContain('There is no file at');
  });
});
