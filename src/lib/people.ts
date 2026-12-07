import type { Expense, Person } from './types';

/** Avatar colours, each paired with a readable text colour. */
export const AVATAR_COLORS = ['#E11D48', '#7C3AED', '#F59E0B', '#0D9488', '#2563EB', '#DB2777', '#EA580C', '#16A34A'];
const DARK_TEXT = new Set(['#F59E0B']);

export function avatarTextColor(bg: string): string {
  return DARK_TEXT.has(bg) ? '#1C1917' : '#FFFFFF';
}

export function initials(name: string): string {
  const parts = name.trim().split(/\s+/);
  return ((parts[0]?.[0] ?? '') + (parts[1]?.[0] ?? '')).toUpperCase() || '?';
}

export function newId(): string {
  return typeof crypto !== 'undefined' && 'randomUUID' in crypto
    ? crypto.randomUUID()
    : Math.random().toString(36).slice(2);
}

export function createPerson(name: string, index: number): Person {
  return { id: newId(), name: name.trim(), color: AVATAR_COLORS[index % AVATAR_COLORS.length] };
}

export function expensesInvolving(personId: string, expenses: Expense[]): number {
  return expenses.filter((e) => e.paidBy === personId || e.splitAmong.includes(personId)).length;
}
