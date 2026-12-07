import { eventTypeLabel, settlementsFor } from '../lib/events';
import { formatMoney } from '../lib/format';
import { routes } from '../lib/router';
import type { Settlement, SplitEvent } from '../lib/types';
import { Avatar } from './Avatar';
import { EventIcon } from './EventIcon';

interface Props {
  events: SplitEvent[];
  onTryExample: () => void;
}

export function HomePage({ events, onTryExample }: Props) {
  const withSettlements = events.map((event) => ({ event, settlements: settlementsFor(event) }));
  const open = withSettlements.filter((x) => x.settlements.length > 0);
  const pending = open.reduce((n, x) => n + x.settlements.length, 0);
  const sorted = [...withSettlements].sort((a, b) => b.event.createdAt.localeCompare(a.event.createdAt));

  return (
    <>
      <section className="hero" aria-labelledby="page-title">
        <div>
          <p className="hero__eyebrow">Shared expenses</p>
          <h1 id="page-title" tabIndex={-1}>
            Split fairly.<br />
            <em>Settle simply.</em>
          </h1>
        </div>
        {events.length > 0 && (
          <dl className="stats">
            <div className="stat stat--accent">
              <dt>Payments to settle</dt>
              <dd>{pending}</dd>
            </div>
            <div className="stat">
              <dt>Open events</dt>
              <dd>
                {open.length}
                <span className="stat__of"> / {events.length}</span>
              </dd>
            </div>
          </dl>
        )}
      </section>

      {events.length === 0 ? (
        <section className="card empty" aria-labelledby="empty-heading">
          <h2 id="empty-heading">Start with an event</h2>
          <p className="muted">
            An event is anything you share costs for: a trip, your flat, a night out. Add the people, log who paid
            for what, and Splitzy works out who pays whom.
          </p>
          <div className="empty__actions">
            <a className="btn btn--primary btn--lg" href={routes.new}>
              Create an event
            </a>
            <button type="button" className="btn btn--outline btn--lg" onClick={onTryExample}>
              Try an example
            </button>
          </div>
        </section>
      ) : (
        <div className="home-layout">
          <section className="card recap" aria-labelledby="recap-heading">
            <header className="card__header">
              <h2 id="recap-heading">To settle</h2>
              <span className="pill">{pending === 0 ? 'all clear' : `${pending} payment${pending === 1 ? '' : 's'}`}</span>
            </header>
            {open.length === 0 ? (
              <div className="all-square">
                <p className="all-square__big">Everyone is square</p>
                <p>No payments left in any event.</p>
              </div>
            ) : (
              <div className="recap__groups">
                {open.map(({ event, settlements }) => (
                  <RecapGroup key={event.id} event={event} settlements={settlements} />
                ))}
              </div>
            )}
          </section>

          <section className="events" aria-labelledby="events-heading">
            <header className="section-header">
              <h2 id="events-heading">Your events</h2>
              <a className="btn btn--primary" href={routes.new}>
                <svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true">
                  <path d="M8 3v10M3 8h10" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
                </svg>
                New event
              </a>
            </header>
            <ul className="event-grid">
              {sorted.map(({ event, settlements }) => (
                <li key={event.id}>
                  <EventCard event={event} pending={settlements.length} />
                </li>
              ))}
            </ul>
          </section>
        </div>
      )}
    </>
  );
}

function RecapGroup({ event, settlements }: { event: SplitEvent; settlements: Settlement[] }) {
  const byId = new Map(event.people.map((p) => [p.id, p]));
  return (
    <div className="recap__group">
      <a className="recap__event" href={routes.event(event.id)}>
        <EventIcon type={event.type} size={16} />
        <span>{event.name}</span>
        <span className="recap__chevron" aria-hidden="true">→</span>
      </a>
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
    </div>
  );
}

function EventCard({ event, pending }: { event: SplitEvent; pending: number }) {
  const shared = event.expenses.filter((e) => e.kind !== 'payment').length;
  const shown = event.people.slice(0, 4);
  return (
    <article className="event-card">
      <p className="event-card__type">
        <EventIcon type={event.type} size={16} />
        {eventTypeLabel(event.type)}
      </p>
      <h3 className="event-card__name">
        <a href={routes.event(event.id)} className="stretched-link">
          {event.name}
        </a>
      </h3>
      <div className="event-card__people">
        <span className="avatar-stack" aria-hidden="true">
          {shown.map((p) => (
            <Avatar key={p.id} person={p} size="sm" />
          ))}
        </span>
        <span className="muted">
          {event.people.length} {event.people.length === 1 ? 'person' : 'people'} · {shared} expense
          {shared === 1 ? '' : 's'}
        </span>
      </div>
      <p className={`event-card__status${pending > 0 ? ' event-card__status--open' : ''}`}>
        {pending > 0 ? `${pending} payment${pending === 1 ? '' : 's'} to settle` : 'All settled'}
      </p>
    </article>
  );
}
