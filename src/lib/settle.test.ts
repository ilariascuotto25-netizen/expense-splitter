import { describe, expect, it } from 'vitest';
import { computeBalances, computeSettlements, splitEvenly } from './settle';
import type { Expense } from './types';

const exp = (amount: number, paidBy: string, splitAmong: string[]): Expense => ({
  id: Math.random().toString(),
  description: 'x',
  amount,
  paidBy,
  splitAmong,
  date: '2026-01-01',
});

describe('splitEvenly', () => {
  it('distributes leftover cents so parts sum to the total', () => {
    expect(splitEvenly(1000, 3)).toEqual([334, 333, 333]);
    expect(splitEvenly(1000, 3).reduce((a, b) => a + b)).toBe(1000);
  });
  it('returns nothing for zero people', () => {
    expect(splitEvenly(500, 0)).toEqual([]);
  });
});

describe('computeBalances', () => {
  it('credits the payer and debits each participant', () => {
    const b = computeBalances(['a', 'b', 'c'], [exp(3000, 'a', ['a', 'b', 'c'])]);
    expect(Object.fromEntries(b)).toEqual({ a: 2000, b: -1000, c: -1000 });
  });
  it('always sums to zero', () => {
    const b = computeBalances(
      ['a', 'b', 'c'],
      [exp(1001, 'a', ['a', 'b', 'c']), exp(777, 'b', ['a', 'c']), exp(50, 'c', ['b'])],
    );
    expect([...b.values()].reduce((x, y) => x + y)).toBe(0);
  });
  it('handles a payer who is not part of the split', () => {
    const b = computeBalances(['a', 'b'], [exp(1000, 'a', ['b'])]);
    expect(Object.fromEntries(b)).toEqual({ a: 1000, b: -1000 });
  });
});

describe('computeSettlements', () => {
  it('settles everyone with at most n - 1 payments', () => {
    const b = computeBalances(
      ['a', 'b', 'c', 'd'],
      [exp(4000, 'a', ['a', 'b', 'c', 'd']), exp(2000, 'b', ['c', 'd'])],
    );
    const s = computeSettlements(b);
    expect(s.length).toBeLessThanOrEqual(3);
    const net = new Map(b);
    for (const { from, to, amount } of s) {
      net.set(from, net.get(from)! + amount);
      net.set(to, net.get(to)! - amount);
    }
    expect([...net.values()].every((v) => v === 0)).toBe(true);
  });
  it('returns nothing when everyone is even', () => {
    expect(computeSettlements(new Map([['a', 0], ['b', 0]]))).toEqual([]);
  });
});
