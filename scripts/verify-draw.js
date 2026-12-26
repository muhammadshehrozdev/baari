// Checks a draw record that was downloaded from Baari:
//   npm run verify-draw -- path/to/record.json
import { readFile } from 'node:fs/promises';
import { readDrawRecord, verifyDraw } from '../shared/draw.js';

const file = process.argv[2];
if (!file) {
  console.error('Usage: npm run verify-draw -- path/to/record.json');
  process.exit(2);
}

let record;
try {
  record = readDrawRecord(await readFile(file, 'utf8'));
} catch (error) {
  console.error(error.code === 'ENOENT' ? `There is no file at ${file}` : 'This is not a draw record from Baari.');
  process.exit(2);
}

const { ok, checks } = await verifyDraw(record);
const nameOf = (id) => record.entries.find((entry) => entry.memberId === id)?.name ?? `unknown member ${id}`;
const line = (passed, text) => console.log(`${passed ? 'ok  ' : 'FAIL'}  ${text}`);

console.log(`${record.committeeName ?? 'Committee'}, ${record.entries.length} members\n`);
line(checks.seal, 'The secret belongs to the code that was fixed before the numbers');
line(checks.members, 'Every member has exactly one turn');
line(checks.order, 'The secret and the numbers give exactly this order');
console.log(`\n${record.order.map((id, index) => `${index + 1}. ${nameOf(id)}`).join('\n')}`);
console.log(ok ? '\nThis draw checks out.' : '\nThis draw does not add up.');
process.exitCode = ok ? 0 : 1;
