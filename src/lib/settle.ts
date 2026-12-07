import type { Expense, Settlement } from './types';

/**
 * Split `amount` cents across `count` people. Leftover cents go to the
 * first people in the list, so the parts always add up to the total.
 */
export function splitEvenly(amount: number, count: number): number[] {
  if (count <= 0) return [];
  const base = Math.floor(amount / count);
  const remainder = amount - base * count;
  return Array.from({ length: count }, (_, i) => base + (i < remainder ? 1 : 0));
}

/**
 * Net balance per person in cents: positive means they are owed money,
 * negative means they owe money. Balances always sum to zero.
 */
export function computeBalances(personIds: string[], expenses: Expense[]): Map<string, number> {
  const balances = new Map<string, number>(personIds.map((id) => [id, 0]));
  const add = (id: string, delta: number) => balances.set(id, (balances.get(id) ?? 0) + delta);

  for (const expense of expenses) {
    if (expense.splitAmong.length === 0) continue;
    add(expense.paidBy, expense.amount);
    const parts = splitEvenly(expense.amount, expense.splitAmong.length);
    expense.splitAmong.forEach((id, i) => add(id, -parts[i]));
  }
  return balances;
}

/**
 * Turn balances into a short list of payments that settles everyone.
 * Greedily matches the biggest debtor with the biggest creditor, which
 * needs at most n - 1 payments.
 */
export function computeSettlements(balances: Map<string, number>): Settlement[] {
  const creditors: { id: string; amount: number }[] = [];
  const debtors: { id: string; amount: number }[] = [];
  for (const [id, amount] of balances) {
    if (amount > 0) creditors.push({ id, amount });
    else if (amount < 0) debtors.push({ id, amount: -amount });
  }
  creditors.sort((a, b) => b.amount - a.amount);
  debtors.sort((a, b) => b.amount - a.amount);

  const settlements: Settlement[] = [];
  let c = 0;
  let d = 0;
  while (c < creditors.length && d < debtors.length) {
    const amount = Math.min(creditors[c].amount, debtors[d].amount);
    settlements.push({ from: debtors[d].id, to: creditors[c].id, amount });
    creditors[c].amount -= amount;
    debtors[d].amount -= amount;
    if (creditors[c].amount === 0) c++;
    if (debtors[d].amount === 0) d++;
  }
  return settlements;
}
