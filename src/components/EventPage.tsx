import { useMemo, useState } from 'react';
import { balancesFor, eventTypeLabel, paymentFor } from '../lib/events';
import { CURRENCIES, formatMoney } from '../lib/format';
import { createPerson, expensesInvolving, newId } from '../lib/people';
import { routes } from '../lib/router';
import { computeSettlements } from '../lib/settle';
import type { Currency, Expense, Person, Settlement, SplitEvent } from '../lib/types';
import { Dialog } from './Dialog';
import { Money } from './Money';
import { TypeEmoji } from './TypeEmoji';
import { ExpenseForm } from './ExpenseForm';
import { ExpenseList } from './ExpenseList';
import { PeoplePanel } from './PeoplePanel';
import { SettleUp } from './SettleUp';

type Update = (fn: (event: SplitEvent) => SplitEvent, message?: string, undoable?: boolean) => void;

interface Props {
  event: SplitEvent;
  onUpdate: Update;
  onDelete: () => void;
  onNotify: (message: string) => void;
}

export function EventPage({ event, onUpdate, onDelete, onNotify }: Props) {
  const { people, expenses, currency } = event;
  const peopleById = useMemo(() => new Map(people.map((p) => [p.id, p])), [people]);
  const balances = useMemo(() => balancesFor(event), [event]);
  const settlements = useMemo(() => computeSettlements(balances), [balances]);
  const totalSpent = useMemo(
    () => expenses.reduce((sum, e) => (e.kind === 'payment' ? sum : sum + e.amount), 0),
    [expenses],
  );
  const toSettle = settlements.reduce((sum, s) => sum + s.amount, 0);
  const [addingExpense, setAddingExpense] = useState(false);
  const [settling, setSettling] = useState(false);

  function addPerson(name: string): string | null {
    const trimmed = name.trim();
    if (!trimmed) return 'Type a name first';
    if (people.some((p) => p.name.toLowerCase() === trimmed.toLowerCase())) return `${trimmed} is already here`;
    onUpdate((e) => ({ ...e, people: [...e.people, createPerson(trimmed, e.people.length)] }));
    return null;
  }

  function removePerson(person: Person) {
    const count = expensesInvolving(person.id, expenses);
    if (count > 0) {
      onNotify(`${person.name} is in ${count} expense${count === 1 ? '' : 's'}. Delete those first.`);
      return;
    }
    onUpdate((e) => ({ ...e, people: e.people.filter((p) => p.id !== person.id) }), `Removed ${person.name}`, true);
  }

  function addExpense(expense: Omit<Expense, 'id'>) {
    onUpdate((e) => ({ ...e, expenses: [...e.expenses, { ...expense, id: newId() }] }), `Added “${expense.description}”`);
    setAddingExpense(false);
  }

  function removeExpense(expense: Expense) {
    onUpdate(
      (e) => ({ ...e, expenses: e.expenses.filter((x) => x.id !== expense.id) }),
      `Deleted “${expense.description}”`,
      true,
    );
  }

  function settle(s: Settlement) {
    const from = peopleById.get(s.from)?.name ?? 'Someone';
    const to = peopleById.get(s.to)?.name ?? 'someone';
    const payment = paymentFor(s, from, to);
    onUpdate((e) => ({ ...e, expenses: [...e.expenses, payment] }), `${from} paid ${to} ${formatMoney(s.amount, currency)}`, true);
  }

  return (
    <div className="group-page">
      <a className="back-link" href={routes.home}>
        <span aria-hidden="true">←</span> All groups
      </a>

      <header className="page-header group-header">
        <div className="group-header__top">
          <div className="group-header__title">
            <TypeEmoji type={event.type} size="xl" />
            <div>
              <p className="hero__eyebrow">{eventTypeLabel(event.type)}</p>
              <h1 id="page-title" tabIndex={-1}>
                {event.name}
              </h1>
            </div>
          </div>
        </div>
        <div className="group-header__bar">
          <p className="page-header__meta">
            {people.length} {people.length === 1 ? 'person' : 'people'} ·{' '}
            {settlements.length === 0
              ? 'all settled'
              : `${settlements.length} payment${settlements.length === 1 ? '' : 's'} to settle`}
          </p>
          <div className="group-header__tools">
            <label htmlFor="event-currency" className="visually-hidden">
              Currency
            </label>
            <select
              id="event-currency"
              className="select-compact"
              value={currency}
              onChange={(e) => onUpdate((ev) => ({ ...ev, currency: e.target.value as Currency }))}
            >
              {CURRENCIES.map((c) => (
                <option key={c.code} value={c.code}>
                  {c.symbol} {c.code}
                </option>
              ))}
            </select>
            <button type="button" className="btn btn--danger btn--sm" onClick={onDelete}>
              Delete group
            </button>
          </div>
        </div>
      </header>

      <dl className="summary">
        <div className="summary__item">
          <dt>Total spent</dt>
          <dd>
            <Money cents={totalSpent} currency={currency} />
          </dd>
        </div>
        <div className="summary__item">
          <dt>Left to settle</dt>
          <dd className={toSettle > 0 ? 'summary__value--open' : undefined}>
            {toSettle > 0 ? <Money cents={toSettle} currency={currency} /> : 'All square'}
          </dd>
        </div>
      </dl>

      <div className="group-sections">
        <PeoplePanel
          people={people}
          onAdd={addPerson}
          onRemove={removePerson}
          pendingPayments={settlements.length}
          onSettleUp={() => setSettling(true)}
        />
        <ExpenseList
          expenses={expenses}
          people={peopleById}
          currency={currency}
          onRemove={removeExpense}
          onAdd={() => setAddingExpense(true)}
          canAdd={people.length >= 2}
        />
      </div>

      <Dialog
        open={settling}
        onClose={() => setSettling(false)}
        title="Settle up"
        description={
          settlements.length === 0
            ? event.name
            : settlements.length === 1
              ? `1 payment settles everything in ${event.name}`
              : `${settlements.length} payments settle everything in ${event.name}`
        }
      >
        <SettleUp
          people={people}
          balances={balances}
          settlements={settlements}
          currency={currency}
          onSettle={settle}
        />
      </Dialog>

      <Dialog
        open={addingExpense}
        onClose={() => setAddingExpense(false)}
        title="Add an expense"
        description={event.name}
      >
        <ExpenseForm people={people} currency={currency} onAdd={addExpense} />
      </Dialog>
    </div>
  );
}
