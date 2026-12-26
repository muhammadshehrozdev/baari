import { describe, expect, it } from 'vitest';
import { readEnv } from '../../src/config/env.js';
import { addMonths, dateInPakistan, dueDateOf, isDate } from '../../src/domain/schedule.js';
import { byImportance, todosFor } from '../../src/domain/todo.js';
import { hashPassword, passwordMatches } from '../../src/lib/password.js';

describe('due dates', () => {
  it('stay on the same day, or the last day of a short month', () => {
    const dates = [1, 2, 3, 4].map((round) => dueDateOf('2027-01-31', round));
    expect(dates).toEqual(['2027-01-31', '2027-02-28', '2027-03-31', '2027-04-30']);
    expect(dueDateOf('2028-01-30', 2)).toBe('2028-02-29');
    expect(dueDateOf('2026-11-05', 4)).toBe('2027-02-05');
    expect(addMonths('2027-03-31', -1)).toBe('2027-02-28');
  });

  it('use the date in Pakistan', () => {
    expect(dateInPakistan(new Date('2026-12-26T18:59:00Z'))).toBe('2026-12-26');
    expect(dateInPakistan(new Date('2026-12-26T19:00:00Z'))).toBe('2026-12-27');
  });

  it('accept only dates that exist', () => {
    expect(['2027-02-28', '2028-02-29'].every(isDate)).toBe(true);
    expect(['2027-02-29', '2027-13-01', '27-01-01', '2027-1-1', ''].some(isDate)).toBe(false);
  });
});

describe('to-dos', () => {
  const view = (changes) => ({
    id: 'c1', name: 'C', viewerId: 'me', seats: 2, currentRound: null, rounds: [], requests: [],
    role: { organizer: true, member: true },
    members: [{ id: 'me', gaveNumber: true }, { id: 'you', gaveNumber: false }],
    draw: { myNumber: 1, openWithoutAllAt: new Date('2027-01-02') },
    ...changes,
  });
  const types = (changes, now) => todosFor(view(changes), now).map((t) => t.type);

  it('ask for the draw when all numbers are in, or a day has passed', () => {
    expect(types({ status: 'sealed' }, new Date('2027-01-01'))).toEqual([]);
    expect(types({ status: 'sealed' }, new Date('2027-01-03'))).toEqual(['draw']);
    expect(types({ status: 'sealed', members: [{ gaveNumber: true }] }, new Date('2027-01-01'))).toEqual(['draw']);
  });

  it('ask to seal once the seats are full', () => {
    expect(types({ status: 'forming' })).toEqual(['seal']);
    expect(types({ status: 'forming', seats: 3 })).toEqual(['invite']);
  });

  it('put what is late first and inviting more people last', () => {
    const todos = [{ type: 'invite' }, { type: 'check_payments' }, { type: 'pay' }, { type: 'pay', overdue: true }];
    expect(todos.sort(byImportance)).toEqual([
      { type: 'pay', overdue: true }, { type: 'pay' }, { type: 'check_payments' }, { type: 'invite' },
    ]);
  });
});

describe('passwords', () => {
  it('match only themselves and never an account without one', async () => {
    const hash = await hashPassword('committee 123');
    expect(await passwordMatches('committee 123', hash)).toBe(true);
    expect(await passwordMatches('committee 124', hash)).toBe(false);
    expect(await passwordMatches('committee 123', undefined)).toBe(false);
    expect(await hashPassword('committee 123')).not.toBe(hash);
  });
});

describe('settings', () => {
  it('stop the start with a clear message that does not repeat the value', () => {
    expect(() => readEnv({})).toThrow('MONGODB_URI: is missing');
    expect(() => readEnv({ MONGODB_URI: 'http://user:secret@host' })).toThrow(/must start with mongodb/);
    expect(() => readEnv({ MONGODB_URI: 'http://user:secret@host' })).not.toThrow(/secret/);
    expect(readEnv({ MONGODB_URI: 'mongodb://x', VERCEL: '1' }).trustProxy).toBe(1);
  });
});
