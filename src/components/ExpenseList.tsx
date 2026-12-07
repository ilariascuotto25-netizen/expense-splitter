import { formatDate, formatMoney } from '../lib/format';
import type { Currency, Expense, Person } from '../lib/types';
import { Avatar } from './Avatar';

interface Props {
  expenses: Expense[];
  people: Map<string, Person>;
  currency: Currency;
  onRemove: (expense: Expense) => void;
}

export function ExpenseList({ expenses, people, currency, onRemove }: Props) {
  const sorted = [...expenses].reverse().sort((a, b) => b.date.localeCompare(a.date));

  return (
    <section className="card card--list" aria-labelledby="list-heading">
      <header className="card__header">
        <h2 id="list-heading">
          <span className="card__step" aria-hidden="true">04</span> History
        </h2>
        <span className="pill">{expenses.length}</span>
      </header>

      {sorted.length === 0 ? (
        <p className="muted">No expenses yet. They'll show up here.</p>
      ) : (
        <ul className="expenses">
          {sorted.map((e) => {
            const payer = people.get(e.paidBy);
            const isPayment = e.kind === 'payment';
            const who =
              e.splitAmong.length === people.size
                ? 'everyone'
                : e.splitAmong.map((id) => people.get(id)?.name ?? '?').join(', ');
            return (
              <li key={e.id} className={`expense${isPayment ? ' expense--payment' : ''}`}>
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
                <p className="expense__amount">{formatMoney(e.amount, currency)}</p>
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
    </section>
  );
}
