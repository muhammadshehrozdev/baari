import { describe, expect, it } from 'vitest';
import { formatDate, initials, money, monthsLater } from './format.js';
import { petalPath, petalsOf } from './plate.js';
import { safeNext } from './share.js';

describe('formats', () => {
  it('write money and dates the way people read them', () => {
    expect(money(1250000)).toBe('Rs 1,250,000');
    expect(formatDate('2027-01-05')).toBe('5 Jan 2027');
    expect(monthsLater('2027-01-31', 1)).toBe('2027-02-01');
  });

  it('make initials from any name', () => {
    expect(['Ayesha Khan', 'Bilal', ' muhammad ali khan ', 'عائشہ خان', '😀'].map(initials)).toEqual(['AK', 'B', 'MK', 'عخ', '😀']);
  });
});

describe('the address after login', () => {
  it('stays inside this site', () => {
    expect(safeNext('/join/abc')).toBe('/join/abc');
    for (const bad of [null, '', 'https://evil.example', '//evil.example', '/\\evil.example', 'javascript:alert(1)']) {
      expect(safeNext(bad)).toBe('/home');
    }
  });
});

describe('the plate', () => {
  const member = (id, gaveNumber = false) => ({ id, name: id, gaveNumber });

  it('shows free seats before the draw', () => {
    const petals = petalsOf({ status: 'sealed', seats: 3, viewerId: 'b', rounds: [], members: [member('a', true), member('b')] });
    expect(petals.map((p) => p.state)).toEqual(['ready', 'taken', 'free']);
    expect(petals[1].mine).toBe(true);
  });

  it('follows the order of the turns after the draw', () => {
    const rounds = [
      { recipientId: 'b', state: 'done' }, { recipientId: 'a', state: 'handed_over' }, { recipientId: 'c', state: 'collecting' },
    ];
    const petals = petalsOf({ status: 'active', seats: 3, viewerId: 'x', rounds, members: ['a', 'b', 'c'].map((id) => member(id)) });
    expect(petals.map((p) => [p.name, p.state])).toEqual([['b', 'done'], ['a', 'done'], ['c', 'now']]);
  });

  it('draws a petal for every possible number of seats', () => {
    for (let seats = 2; seats <= 24; seats += 1) expect(petalPath(seats)).not.toMatch(/NaN|Infinity/);
  });
});
