import { describe, expect, it } from 'vitest';
import { countDone, describeError, isValidTitle, normalizeTitle, removeById, sortTodos, summarize, upsert } from './logic.js';

describe('normalizeTitle', () => {
  it('trims and collapses whitespace', () => {
    expect(normalizeTitle('  a   b \n c ')).toBe('a b c');
  });

  it('returns empty string for non-strings', () => {
    expect(normalizeTitle(42)).toBe('');
    expect(normalizeTitle(null)).toBe('');
  });
});

describe('isValidTitle', () => {
  it('rejects blank and over-long titles', () => {
    expect(isValidTitle('  ')).toBe(false);
    expect(isValidTitle('x'.repeat(121))).toBe(false);
  });

  it('accepts a normal title and the 120 boundary', () => {
    expect(isValidTitle('beli kopi')).toBe(true);
    expect(isValidTitle('x'.repeat(120))).toBe(true);
  });
});

describe('summarize', () => {
  it('counts total, done and open', () => {
    const todos = [
      { id: 1, done: true },
      { id: 2, done: false },
      { id: 3, done: true },
    ];
    expect(summarize(todos)).toEqual({ total: 3, done: 2, open: 1 });
    expect(countDone([])).toBe(0);
  });
});

describe('upsert', () => {
  it('appends unknown ids without mutating the input array', () => {
    const source = [{ id: 1 }];
    const result = upsert(source, { id: 2 });
    expect(result).toEqual([{ id: 1 }, { id: 2 }]);
    expect(source).toHaveLength(1);
  });

  it('replaces an existing id in place', () => {
    const source = [{ id: 1, done: false }, { id: 2, done: false }];
    expect(upsert(source, { id: 1, done: true })).toEqual([{ id: 1, done: true }, { id: 2, done: false }]);
  });
});

describe('removeById', () => {
  it('drops the matching todo and keeps the rest', () => {
    expect(removeById([{ id: 1 }, { id: 2 }], 1)).toEqual([{ id: 2 }]);
    expect(removeById([{ id: 1 }], 9)).toHaveLength(1);
  });
});

describe('sortTodos', () => {
  it('puts open first, newest first, and does not mutate input', () => {
    const source = [
      { id: 1, done: true },
      { id: 2, done: false },
      { id: 3, done: false },
    ];
    expect(sortTodos(source).map((t) => t.id)).toEqual([3, 2, 1]);
    expect(source.map((t) => t.id)).toEqual([1, 2, 3]);
  });

  it('keeps the original order for items tied on done and id', () => {
    const source = [
      { id: 5, done: false, title: 'first' },
      { id: 5, done: false, title: 'second' },
    ];
    expect(sortTodos(source).map((t) => t.title)).toEqual(['first', 'second']);
  });
});

describe('describeError', () => {
  it('prefers Error message, then string, then fallback', () => {
    expect(describeError(new Error('boom'))).toBe('boom');
    expect(describeError('plain')).toBe('plain');
    expect(describeError(null)).toBe('Terjadi kesalahan tidak dikenal');
  });

  it('falls back for an Error with an empty message and for an empty string', () => {
    expect(describeError(new Error(''))).toBe('Terjadi kesalahan tidak dikenal');
    expect(describeError('')).toBe('Terjadi kesalahan tidak dikenal');
  });
});
