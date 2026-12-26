import { readFileSync, readdirSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { ERRORS } from '../../../server/src/lib/errors.js';
import { en } from './en.js';
import { translate } from './index.jsx';
import { ur } from './ur.js';

const variants = (text) => (typeof text === 'object' ? Object.values(text) : [text]);
const placeholders = (text) => [...new Set(variants(text).flatMap((v) => v.match(/\{\w+\}/g) ?? []))].sort();
const source = readdirSync('src', { recursive: true })
  .filter((file) => /\.jsx?$/.test(file) && !/i18n|test/.test(file))
  .map((file) => readFileSync(`src/${file}`, 'utf8'))
  .join('\n');

describe('texts', () => {
  it('exist in both languages, with the same values inside', () => {
    expect(Object.keys(ur)).toEqual(Object.keys(en));
    for (const key of Object.keys(en)) {
      expect(placeholders(ur[key]), key).toEqual(placeholders(en[key]));
      expect(typeof ur[key], key).toBe(typeof en[key]);
    }
  });

  it('exist for every key the pages use', () => {
    const used = [...source.matchAll(/\bt\([^)]*?'([a-z_]+\.[a-z_]+)'/g)].map((match) => match[1]);
    expect(used.length).toBeGreaterThan(150);
    expect(used.filter((key) => !(key in en))).toEqual([]);
  });

  it('exist for every error of the API', () => {
    const missing = Object.keys(ERRORS).filter((code) => !(`error.${code}` in en));
    expect(missing).toEqual([]);
  });

  it('are all used somewhere', () => {
    // Keys such as `method.${method}` are put together in the code; the part in front is enough.
    const starts = [...source.matchAll(/`([a-z_]+\.[a-z_]*)\$\{/g)].map((match) => match[1]);
    const unused = Object.keys(en).filter((key) => !source.includes(`'${key}'`) && !starts.some((s) => key.startsWith(s)));
    expect(unused).toEqual([]);
  });

  it('fill in values and choose singular or plural', () => {
    expect(translate('en', 'home.todo', { count: 1 })).toBe('One thing to do');
    expect(translate('ur', 'home.todo', { count: 3 })).toBe('3 kaam baqi hain');
  });
});
