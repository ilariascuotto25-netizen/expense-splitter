import { useEffect, useMemo, useRef, useState } from 'react';
import { BalancesPanel } from './components/BalancesPanel';
import { ExpenseForm } from './components/ExpenseForm';
import { ExpenseList } from './components/ExpenseList';
import { PeoplePanel } from './components/PeoplePanel';
import { formatMoney, todayISO } from './lib/format';
import { createPerson, expensesInvolving, newId } from './lib/people';
import { sampleState } from './lib/sample';
import { computeBalances, computeSettlements } from './lib/settle';
import { usePersistentState } from './lib/storage';
import { useTheme } from './lib/theme';
import type { AppState, Currency, Expense, Person, Settlement } from './lib/types';

interface Toast {
  message: string;
  undo?: AppState;
}

const CURRENCIES: Currency[] = ['EUR', 'USD', 'GBP'];

export default function App() {
  const [state, setState] = usePersistentState();
  const { people, expenses, currency } = state;
  const [toast, setToast] = useState<Toast | null>(null);
  const [theme, toggleTheme] = useTheme();
  const toastTimer = useRef<number | undefined>(undefined);

  const peopleById = useMemo(() => new Map(people.map((p) => [p.id, p])), [people]);
  const balances = useMemo(() => computeBalances(people.map((p) => p.id), expenses), [people, expenses]);
  const settlements = useMemo(() => computeSettlements(balances), [balances]);
  const totalSpent = expenses.filter((e) => e.kind !== 'payment').reduce((sum, e) => sum + e.amount, 0);

  useEffect(() => () => window.clearTimeout(toastTimer.current), []);

  function notify(message: string, undo?: AppState) {
    window.clearTimeout(toastTimer.current);
    setToast({ message, undo });
    toastTimer.current = window.setTimeout(() => setToast(null), 6000);
  }

  function addPerson(name: string): string | null {
    const trimmed = name.trim();
    if (!trimmed) return 'Type a name first';
    if (people.some((p) => p.name.toLowerCase() === trimmed.toLowerCase())) return `${trimmed} is already here`;
    setState((s) => ({ ...s, people: [...s.people, createPerson(trimmed, s.people.length)] }));
    return null;
  }

  function removePerson(person: Person) {
    const count = expensesInvolving(person.id, expenses);
    if (count > 0) {
      notify(`${person.name} is in ${count} expense${count === 1 ? '' : 's'}. Delete those first.`);
      return;
    }
    const before = state;
    setState((s) => ({ ...s, people: s.people.filter((p) => p.id !== person.id) }));
    notify(`Removed ${person.name}`, before);
  }

  function addExpense(expense: Omit<Expense, 'id'>) {
    setState((s) => ({ ...s, expenses: [...s.expenses, { ...expense, id: newId() }] }));
    notify(`Added “${expense.description}”`);
  }

  function removeExpense(expense: Expense) {
    const before = state;
    setState((s) => ({ ...s, expenses: s.expenses.filter((e) => e.id !== expense.id) }));
    notify(`Deleted “${expense.description}”`, before);
  }

  function settle(s: Settlement) {
    const from = peopleById.get(s.from)?.name ?? 'Someone';
    const to = peopleById.get(s.to)?.name ?? 'someone';
    const before = state;
    setState((st) => ({
      ...st,
      expenses: [
        ...st.expenses,
        {
          id: newId(),
          description: `${from} paid ${to}`,
          amount: s.amount,
          paidBy: s.from,
          splitAmong: [s.to],
          date: todayISO(),
          kind: 'payment',
        },
      ],
    }));
    notify(`${from} paid ${to} ${formatMoney(s.amount, currency)}`, before);
  }

  function reset() {
    if (!window.confirm('Clear all people and expenses? You can undo right after.')) return;
    const before = state;
    setState({ people: [], expenses: [], currency });
    notify('Cleared everything', before);
  }

  function loadSample() {
    setState(sampleState());
    notify('Loaded an example trip');
  }

  return (
    <>
      <a className="skip-link" href="#main">Skip to content</a>

      <header className="topbar">
        <div className="topbar__inner">
          <p className="brand">
            <span className="brand__mark" aria-hidden="true">
              <svg viewBox="0 0 16 16" width="14" height="14">
                <circle cx="8" cy="3" r="1.6" fill="currentColor" />
                <rect x="2" y="7" width="12" height="2" rx="1" fill="currentColor" />
                <circle cx="8" cy="13" r="1.6" fill="currentColor" />
              </svg>
            </span>
            <span>
              Splitzy<span className="brand__dot" aria-hidden="true">.</span>
            </span>
          </p>
          <div className="topbar__actions">
            <label htmlFor="currency" className="visually-hidden">Currency</label>
            <select
              id="currency"
              className="select-compact"
              value={currency}
              onChange={(e) => setState((s) => ({ ...s, currency: e.target.value as Currency }))}
            >
              {CURRENCIES.map((c) => (
                <option key={c} value={c}>{c}</option>
              ))}
            </select>
            <button
              type="button"
              className="icon-btn theme-toggle"
              onClick={toggleTheme}
              aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
              title={theme === 'dark' ? 'Light mode' : 'Dark mode'}
            >
              {theme === 'dark' ? (
                <svg viewBox="0 0 20 20" width="17" height="17" aria-hidden="true">
                  <circle cx="10" cy="10" r="3.5" fill="none" stroke="currentColor" strokeWidth="1.6" />
                  <path
                    d="M10 2v2M10 16v2M2 10h2M16 10h2M4.3 4.3l1.4 1.4M14.3 14.3l1.4 1.4M4.3 15.7l1.4-1.4M14.3 5.7l1.4-1.4"
                    stroke="currentColor"
                    strokeWidth="1.6"
                    strokeLinecap="round"
                  />
                </svg>
              ) : (
                <svg viewBox="0 0 20 20" width="17" height="17" aria-hidden="true">
                  <path
                    d="M16.5 12.2A7 7 0 0 1 7.8 3.5a7 7 0 1 0 8.7 8.7Z"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.6"
                    strokeLinejoin="round"
                  />
                </svg>
              )}
            </button>
            {people.length > 0 || expenses.length > 0 ? (
              <button type="button" className="btn btn--ghost btn--sm" onClick={reset}>Reset</button>
            ) : (
              <button type="button" className="btn btn--ghost btn--sm" onClick={loadSample}>Try an example</button>
            )}
          </div>
        </div>
      </header>

      <main id="main" className="page">
        <section className="hero" aria-labelledby="hero-heading">
          <div>
            <p className="hero__eyebrow">Shared expenses</p>
            <h1 id="hero-heading">
              Split fairly.<br />
              <em>Settle simply.</em>
            </h1>
          </div>
          <dl className="stats">
            <div className="stat">
              <dt>Total spent</dt>
              <dd>{formatMoney(totalSpent, currency)}</dd>
            </div>
            <div className="stat stat--accent">
              <dt>Payments to settle</dt>
              <dd>{settlements.length}</dd>
            </div>
          </dl>
        </section>

        <div className="layout">
          <div className="layout__main">
            <PeoplePanel people={people} onAdd={addPerson} onRemove={removePerson} />
            <ExpenseForm people={people} currency={currency} onAdd={addExpense} />
          </div>
          <div className="layout__side">
            <BalancesPanel
              people={people}
              balances={balances}
              settlements={settlements}
              currency={currency}
              onSettle={settle}
            />
            <ExpenseList expenses={expenses} people={peopleById} currency={currency} onRemove={removeExpense} />
          </div>
        </div>
      </main>

      <footer className="footer">
        <p>Your data stays in this browser. Nothing is uploaded.</p>
      </footer>

      <div className="toast-region" role="status" aria-live="polite">
        {toast && (
          <div className="toast">
            <span>{toast.message}</span>
            {toast.undo && (
              <button
                type="button"
                className="toast__undo"
                onClick={() => {
                  setState(toast.undo!);
                  setToast(null);
                }}
              >
                Undo
              </button>
            )}
          </div>
        )}
      </div>
    </>
  );
}
