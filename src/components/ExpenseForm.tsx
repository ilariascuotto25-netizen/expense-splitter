import { useEffect, useState, type FormEvent } from 'react';
import { formatMoney, parseAmount, todayISO } from '../lib/format';
import { splitEvenly } from '../lib/settle';
import type { Currency, Expense, Person } from '../lib/types';
import { Avatar } from './Avatar';

interface Props {
  people: Person[];
  currency: Currency;
  onAdd: (expense: Omit<Expense, 'id'>) => void;
}

type Errors = Partial<Record<'description' | 'amount' | 'split', string>>;

export function ExpenseForm({ people, currency, onAdd }: Props) {
  const [description, setDescription] = useState('');
  const [amount, setAmount] = useState('');
  const [paidBy, setPaidBy] = useState(people[0]?.id ?? '');
  const [splitAmong, setSplitAmong] = useState<string[]>(people.map((p) => p.id));
  const [date, setDate] = useState(todayISO());
  const [errors, setErrors] = useState<Errors>({});

  // Keep selections valid as people are added or removed.
  const peopleKey = people.map((p) => p.id).join(',');
  useEffect(() => {
    const ids = new Set(people.map((p) => p.id));
    setPaidBy((current) => (ids.has(current) ? current : people[0]?.id ?? ''));
    setSplitAmong((current) => {
      const kept = current.filter((id) => ids.has(id));
      const added = people.filter((p) => !current.includes(p.id)).map((p) => p.id);
      return [...kept, ...added];
    });
  }, [peopleKey]);

  const disabled = people.length < 2;
  const cents = parseAmount(amount);
  const share = cents && splitAmong.length ? splitEvenly(cents, splitAmong.length)[0] : null;
  const allSelected = splitAmong.length === people.length;

  function toggle(id: string) {
    setSplitAmong((current) => (current.includes(id) ? current.filter((x) => x !== id) : [...current, id]));
  }

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    const next: Errors = {};
    if (!description.trim()) next.description = 'What was it for?';
    if (cents === null) next.amount = 'Enter an amount above zero, like 12.50';
    if (splitAmong.length === 0) next.split = 'Pick at least one person';
    setErrors(next);
    if (Object.keys(next).length > 0 || cents === null) return;

    // Keep the split order matching the people list so leftover cents land predictably.
    const ordered = people.map((p) => p.id).filter((id) => splitAmong.includes(id));
    onAdd({ description: description.trim(), amount: cents, paidBy, splitAmong: ordered, date, kind: 'expense' });
    setDescription('');
    setAmount('');
    setErrors({});
    document.getElementById('expense-description')?.focus();
    // Keep the payer: people often log several of their own expenses in a row.
  }

  return (
    <section className="card card--form" aria-labelledby="add-heading">
      <header className="card__header">
        <h2 id="add-heading">
          <span className="card__step" aria-hidden="true">02</span> Add an expense
        </h2>
      </header>

      {disabled ? (
        <p className="muted">You need at least two people before adding expenses.</p>
      ) : (
        <form className="expense-form" onSubmit={handleSubmit} noValidate>
          <fieldset className="field field--wide payer">
            <legend>Who paid?</legend>
            <div className="split__options">
              {people.map((p) => (
                <label key={p.id} className={`toggle toggle--radio${paidBy === p.id ? ' toggle--on' : ''}`}>
                  <input
                    type="radio"
                    name="expense-payer"
                    value={p.id}
                    checked={paidBy === p.id}
                    onChange={() => setPaidBy(p.id)}
                  />
                  <Avatar person={p} size="sm" />
                  <span>{p.name}</span>
                </label>
              ))}
            </div>
          </fieldset>

          <div className="field field--wide">
            <label htmlFor="expense-description">What for?</label>
            <input
              id="expense-description"
              type="text"
              placeholder="Dinner, taxi, tickets…"
              maxLength={60}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              aria-invalid={errors.description ? true : undefined}
              aria-describedby={errors.description ? 'description-error' : undefined}
            />
            {errors.description && <p id="description-error" className="field-error">{errors.description}</p>}
          </div>

          <div className="field">
            <label htmlFor="expense-amount">Amount ({currency})</label>
            <input
              id="expense-amount"
              type="text"
              inputMode="decimal"
              placeholder="0.00"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              aria-invalid={errors.amount ? true : undefined}
              aria-describedby={errors.amount ? 'amount-error' : undefined}
            />
            {errors.amount && <p id="amount-error" className="field-error">{errors.amount}</p>}
          </div>

          <div className="field">
            <label htmlFor="expense-date">Date</label>
            <input id="expense-date" type="date" value={date} onChange={(e) => setDate(e.target.value || todayISO())} />
          </div>

          <fieldset
            className="field field--wide split"
            aria-describedby={errors.split ? 'split-error' : undefined}
          >
            <legend>
              Split equally between
              <button
                type="button"
                className="link-btn"
                onClick={() => setSplitAmong(allSelected ? [] : people.map((p) => p.id))}
              >
                {allSelected ? 'Clear' : 'Everyone'}
              </button>
            </legend>
            <div className="split__options">
              {people.map((p) => {
                const checked = splitAmong.includes(p.id);
                return (
                  <label key={p.id} className={`toggle${checked ? ' toggle--on' : ''}`}>
                    <input type="checkbox" checked={checked} onChange={() => toggle(p.id)} />
                    <Avatar person={p} size="sm" />
                    <span>{p.name}</span>
                  </label>
                );
              })}
            </div>
            {errors.split && <p id="split-error" className="field-error">{errors.split}</p>}
          </fieldset>

          <div className="expense-form__footer field--wide">
            <p className="share" aria-live="polite">
              {share !== null ? (
                <>
                  <strong>{formatMoney(share, currency)}</strong> each
                  {splitAmong.length > 1 && cents! % splitAmong.length !== 0 ? ' (roughly)' : ''}
                </>
              ) : (
                'Enter an amount to see each share'
              )}
            </p>
            <button type="submit" className="btn btn--primary btn--lg">Add expense</button>
          </div>
        </form>
      )}
    </section>
  );
}
