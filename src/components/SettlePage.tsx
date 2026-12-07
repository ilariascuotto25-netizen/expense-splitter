import { settlementsFor } from '../lib/events';
import { formatMoney } from '../lib/format';
import { routes } from '../lib/router';
import type { Settlement, SplitEvent } from '../lib/types';
import { EventIcon } from './EventIcon';

interface Props {
  events: SplitEvent[];
}

/** Every payment still to settle, across all events, grouped by event. */
export function SettlePage({ events }: Props) {
  const open = events
    .map((event) => ({ event, settlements: settlementsFor(event) }))
    .filter((x) => x.settlements.length > 0);
  const pending = open.reduce((n, x) => n + x.settlements.length, 0);

  return (
    <>
      <a className="back-link" href={routes.home}>
        <span aria-hidden="true">←</span> All groups
      </a>
      <header className="page-header">
        <p className="hero__eyebrow">Across all groups</p>
        <h1 id="page-title" tabIndex={-1}>
          {pending === 0 ? 'Everyone is square' : `${pending} payment${pending === 1 ? '' : 's'} to settle`}
        </h1>
      </header>

      {open.length === 0 ? (
        <section className="card empty">
          <p className="muted">No payments left in any group.</p>
          <div className="empty__actions">
            <a className="btn btn--primary" href={routes.home}>
              Back to all groups
            </a>
          </div>
        </section>
      ) : (
        <div className="settle-groups">
          {open.map(({ event, settlements }) => (
            <SettleGroup key={event.id} event={event} settlements={settlements} />
          ))}
        </div>
      )}
    </>
  );
}

function SettleGroup({ event, settlements }: { event: SplitEvent; settlements: Settlement[] }) {
  const byId = new Map(event.people.map((p) => [p.id, p]));
  const headingId = `settle-${event.id}`;
  return (
    <section className="card recap" aria-labelledby={headingId}>
      <header className="card__header">
        <h2 id={headingId} className="recap__title">
          <EventIcon type={event.type} size={18} />
          {event.name}
        </h2>
        <a className="recap__open" href={routes.event(event.id)}>
          Open group <span aria-hidden="true">→</span>
          <span className="visually-hidden"> {event.name}</span>
        </a>
      </header>
      <ul className="recap__list">
        {settlements.map((s) => (
          <li key={`${s.from}-${s.to}`} className="recap__item">
            <span className="recap__who">
              {byId.get(s.from)?.name}
              <span className="settlement__arrow" aria-hidden="true">→</span>
              <span className="visually-hidden"> pays </span>
              {byId.get(s.to)?.name}
            </span>
            <span className="recap__amount num">{formatMoney(s.amount, event.currency)}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}
