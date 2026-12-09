import { useState, type MouseEvent } from 'react';
import { burstFrom, prefersReducedMotion } from '../lib/celebrate';
import { formatMoney } from '../lib/format';
import type { Currency, Person, Settlement } from '../lib/types';
import { Avatar } from './Avatar';
import { Money } from './Money';

interface Props {
  people: Person[];
  balances: Map<string, number>;
  settlements: Settlement[];
  currency: Currency;
  onSettle: (s: Settlement) => void;
}

/** The settle-up view: the fewest payments that clear the group, plus everyone's balance. */
export function SettleUp({ people, balances, settlements, currency, onSettle }: Props) {
  const byId = new Map(people.map((p) => [p.id, p]));
  const max = Math.max(1, ...[...balances.values()].map(Math.abs));
  const hasActivity = [...balances.values()].some((v) => v !== 0);
  const [leaving, setLeaving] = useState<string | null>(null);

  // Celebrate first: a spark from the button and the row turning into a check,
  // then record the payment once the row has slid away.
  function markPaid(s: Settlement, e: MouseEvent<HTMLButtonElement>) {
    if (leaving) return;
    if (prefersReducedMotion()) {
      onSettle(s);
      return;
    }
    burstFrom(e.currentTarget);
    setLeaving(`${s.from}-${s.to}`);
    window.setTimeout(() => {
      setLeaving(null);
      onSettle(s);
    }, 520);
  }

  return (
    <div className="settle-up">
      {settlements.length === 0 ? (
        <div className="all-square">
          {!hasActivity && people.length >= 2 && (
            <svg className="all-square__check" viewBox="0 0 48 48" width="48" height="48" aria-hidden="true">
              <circle cx="24" cy="24" r="22" />
              <path d="M15 24.5l6 6 12-13" />
            </svg>
          )}
          <p className="all-square__big">{hasActivity || people.length < 2 ? 'Nothing to settle yet' : 'All square'}</p>
          <p>
            {people.length < 2
              ? 'Add your crew and a few expenses.'
              : 'Nobody owes anybody right now.'}
          </p>
        </div>
      ) : (
        <ol className="settlements" aria-label="Payments that settle all debts">
          {settlements.map((s) => {
            const from = byId.get(s.from);
            const to = byId.get(s.to);
            if (!from || !to) return null;
            return (
              <li
                key={`${s.from}-${s.to}`}
                className={`settlement${leaving === `${s.from}-${s.to}` ? ' settlement--leaving' : ''}`}
              >
                <div className="settlement__who">
                  <Avatar person={from} />
                  <p>
                    <strong>{from.name}</strong>
                    <span className="settlement__arrow" aria-hidden="true">→</span>
                    <span className="visually-hidden"> pays </span>
                    <strong>{to.name}</strong>
                  </p>
                </div>
                <div className="settlement__right">
                  <Money cents={s.amount} currency={currency} className="settlement__amount" />
                  <button
                    type="button"
                    className="btn btn--outline btn--sm settlement__pay"
                    onClick={(e) => markPaid(s, e)}
                    disabled={leaving !== null}
                    aria-label={`Mark ${from.name}'s payment of ${formatMoney(s.amount, currency)} to ${to.name} as paid`}
                  >
                    {leaving === `${s.from}-${s.to}` ? (
                      <>
                        <svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true">
                          <path d="M3 8.5l3.2 3L13 4.5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                        </svg>
                        Paid
                      </>
                    ) : (
                      'Mark paid'
                    )}
                  </button>
                </div>
              </li>
            );
          })}
        </ol>
      )}

      {people.length > 0 && (
        <>
          <h3 className="balances__heading">Balances</h3>
          <ul className="balances">
            {people.map((p) => {
              const value = balances.get(p.id) ?? 0;
              const pct = (Math.abs(value) / max) * 50;
              const state = value > 0 ? 'owed' : value < 0 ? 'owes' : 'even';
              const label =
                state === 'owed'
                  ? `gets back ${formatMoney(value, currency)}`
                  : state === 'owes'
                    ? `owes ${formatMoney(-value, currency)}`
                    : 'is settled up';
              return (
                <li key={p.id} className={`balance balance--${state}`}>
                  <span className="balance__name">{p.name}</span>
                  <span className="balance__track" aria-hidden="true">
                    <span
                      className="balance__bar"
                      style={state === 'owes' ? { right: '50%', width: `${pct}%` } : { left: '50%', width: `${pct}%` }}
                    />
                  </span>
                  <span className="balance__value">
                    <span className="visually-hidden">{p.name} {label}</span>
                    <span aria-hidden="true">
                      {state === 'even' ? '—' : `${value > 0 ? '+' : '−'}${formatMoney(Math.abs(value), currency)}`}
                    </span>
                  </span>
                </li>
              );
            })}
          </ul>
        </>
      )}
    </div>
  );
}
