import type { CSSProperties } from 'react';
import { formatDate } from '../lib/format';
import type { Currency, Expense, Person } from '../lib/types';
import { Avatar } from './Avatar';
import { Money } from './Money';

interface Props {
  expenses: Expense[];
  people: Map<string, Person>;
  currency: Currency;
  onRemove: (expense: Expense) => void;
  onAdd: () => void;
  /** False until the group has at least two people. */
  canAdd: boolean;
}

export function ExpenseList({ expenses, people, currency, onRemove, onAdd, canAdd }: Props) {
  const sorted = [...expenses].reverse().sort((a, b) => b.date.localeCompare(a.date));

  return (
    <section className="card card--list" aria-labelledby="list-heading">
      <header className="card__header">
        <h2 id="list-heading">Expenses</h2>
        <span className="pill">{expenses.length}</span>
      </header>

      {sorted.length === 0 ? (
        <div className="empty-inline">
          <span className="empty-inline__emoji" aria-hidden="true">
            🧾
          </span>
          <p className="empty-inline__title">No expenses yet</p>
          <p className="muted">
            {canAdd
              ? 'Add the first one: who paid, how much, and who it was for.'
              : 'Once your crew has two people, add what everyone paid for.'}
          </p>
        </div>
      ) : (
        <ul className="expenses">
          {sorted.map((e, index) => {
            const payer = people.get(e.paidBy);
            const isPayment = e.kind === 'payment';
            const who =
              e.splitAmong.length === people.size
                ? 'everyone'
                : e.splitAmong.map((id) => people.get(id)?.name ?? '?').join(', ');
            return (
              <li
                key={e.id}
                className={`expense${isPayment ? ' expense--payment' : ''}`}
                style={{ '--i': Math.min(index, 8) } as CSSProperties}
              >
                {payer && <Avatar person={payer} />}
                <div className="expense__body">
                  <p className="expense__title">{e.description}</p>
                  <p className="expense__meta">
                    {isPayment ? (
                      <><span className="tag">Paid</span>Settle-up · {formatDate(e.date)}</>
                    ) : (
                      <>
                        <strong>{payer?.name ?? 'Someone'}</strong> paid · split with {who} · {formatDate(e.date)}
                      </>
                    )}
                  </p>
                </div>
                <p className="expense__amount">
                  <Money cents={e.amount} currency={currency} />
                </p>
                <button
                  type="button"
                  className="icon-btn icon-btn--danger"
                  onClick={() => onRemove(e)}
                  aria-label={`Delete ${e.description}`}
                >
                  <svg viewBox="0 0 20 20" width="18" height="18" aria-hidden="true">
                    <path
                      d="M4 6h12M8 6V4h4v2M6 6l1 10h6l1-10"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  </svg>
                </button>
              </li>
            );
          })}
        </ul>
      )}

      <div className="card__footer">
        <button type="button" className="btn btn--primary btn--lg btn--block" onClick={onAdd} disabled={!canAdd}>
          <svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true">
            <path d="M8 3v10M3 8h10" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
          </svg>
          Add expense
        </button>
        {!canAdd && <p className="card__hint">Add at least two people to the crew first.</p>}
      </div>
    </section>
  );
}
