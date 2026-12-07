import { describe, expect, it } from 'vitest';
import { paymentFor } from './events';
import { computeBalances, computeSettlements } from './settle';
import type { Expense } from './types';

const ids = ['ila', 'theuz', 'sam'];
const expenses: Expense[] = [
  { id: '1', description: 'Rent', amount: 9000, paidBy: 'ila', splitAmong: ids, date: '2026-12-01' },
  { id: '2', description: 'Food', amount: 3000, paidBy: 'sam', splitAmong: ids, date: '2026-12-02' },
];

describe('paymentFor', () => {
  it('records the debtor as the payer and the creditor as the receiver', () => {
    const p = paymentFor({ from: 'theuz', to: 'ila', amount: 500 }, 'theuz', 'ila');
    expect(p).toMatchObject({ paidBy: 'theuz', splitAmong: ['ila'], amount: 500, kind: 'payment' });
  });

  it('marking every suggested payment as paid settles the group', () => {
    const settlements = computeSettlements(computeBalances(ids, expenses));
    expect(settlements.length).toBeGreaterThan(0);
    const payments = settlements.map((s) => paymentFor(s, s.from, s.to));
    const after = computeBalances(ids, [...expenses, ...payments]);
    expect([...after.values()].every((v) => v === 0)).toBe(true);
    expect(computeSettlements(after)).toEqual([]);
  });
});
