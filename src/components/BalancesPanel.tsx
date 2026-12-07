import { formatMoney } from '../lib/format';
import type { Currency, Person, Settlement } from '../lib/types';
import { Avatar } from './Avatar';

interface Props {
  people: Person[];
  balances: Map<string, number>;
  settlements: Settlement[];
  currency: Currency;
  onSettle: (s: Settlement) => void;
}

export function BalancesPanel({ people, balances, settlements, currency, onSettle }: Props) {
  const byId = new Map(people.map((p) => [p.id, p]));
  const max = Math.max(1, ...[...balances.values()].map(Math.abs));
  const hasActivity = [...balances.values()].some((v) => v !== 0);

  return (
    <section className="card card--settle" aria-labelledby="settle-heading">
      <header className="card__header">
        <h2 id="settle-heading">
          <span className="card__step" aria-hidden="true">03</span> Who owes who
        </h2>
      </header>

      {settlements.length === 0 ? (
        <div className="all-square">
          <p className="all-square__big">{hasActivity || people.length < 2 ? 'Nothing to settle yet' : 'All square'}</p>
          <p>
            {people.length < 2
              ? 'Add your crew and a few expenses.'
              : 'Nobody owes anybody. Add an expense to get going.'}
          </p>
        </div>
      ) : (
        <ol className="settlements" aria-label="Payments that settle all debts">
          {settlements.map((s) => {
            const from = byId.get(s.from);
            const to = byId.get(s.to);
            if (!from || !to) return null;
            return (
              <li key={`${s.from}-${s.to}`} className="settlement">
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
                  <span className="settlement__amount">{formatMoney(s.amount, currency)}</span>
                  <button
                    type="button"
                    className="btn btn--outline btn--sm"
                    onClick={() => onSettle(s)}
                    aria-label={`Mark ${from.name}'s payment of ${formatMoney(s.amount, currency)} to ${to.name} as paid`}
                  >
                    Mark paid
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
    </section>
  );
}
