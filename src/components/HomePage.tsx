import type { CSSProperties } from 'react';
import { eventTypeLabel, settlementsFor } from '../lib/events';
import { routes } from '../lib/router';
import type { SplitEvent } from '../lib/types';
import { Avatar } from './Avatar';
import { FriendsCard } from './FriendsCard';
import { Money } from './Money';
import { TypeEmoji } from './TypeEmoji';

const HOW_IT_WORKS = [
  { emoji: '👥', title: 'Create a group', text: 'Name it and add the people.' },
  { emoji: '🧾', title: 'Add expenses', text: 'Who paid, how much, and for whom.' },
  { emoji: '🤝', title: 'Settle up', text: 'See the fewest payments to even out.' },
];

interface Props {
  events: SplitEvent[];
  friends: string[];
  onTryExample: () => void;
  onAddFriend: (name: string) => string | null;
  onRenameFriend: (from: string, to: string) => string | null;
  onRemoveFriend: (name: string) => void;
}

export function HomePage({ events, friends, onTryExample, onAddFriend, onRenameFriend, onRemoveFriend }: Props) {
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
              <dt id="pending-label">Payments to settle</dt>
              <dd>
                {pending > 0 ? (
                  <a className="stat__link" href={routes.settle} aria-describedby="pending-label">
                    {pending}
                    <span className="stat__hint">
                      View <span aria-hidden="true">→</span>
                    </span>
                  </a>
                ) : (
                  pending
                )}
              </dd>
            </div>
          </dl>
        )}
      </section>

      {events.length === 0 ? (
        <section className="card empty empty--home" aria-labelledby="empty-heading">
          <h2 id="empty-heading">Start your first group</h2>
          <p className="muted">
            A group is anyone you share costs with: on a trip, in your flat, on a night out.
          </p>
          <ol className="how-it-works">
            {HOW_IT_WORKS.map((step) => (
              <li key={step.title} className="how-it-works__step">
                <span className="how-it-works__emoji" aria-hidden="true">
                  {step.emoji}
                </span>
                <span>
                  <strong>{step.title}</strong>
                  <span className="muted">{step.text}</span>
                </span>
              </li>
            ))}
          </ol>
          <div className="empty__actions">
            <a className="btn btn--primary btn--lg" href={routes.new}>
              Create a group
            </a>
            <button type="button" className="btn btn--outline btn--lg" onClick={onTryExample}>
              Try an example
            </button>
          </div>
        </section>
      ) : (
        <div>
          <section className="events" aria-labelledby="events-heading">
            <header className="section-header">
              <h2 id="events-heading">Your groups</h2>
              <a className="btn btn--primary" href={routes.new}>
                <svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true">
                  <path d="M8 3v10M3 8h10" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
                </svg>
                New group
              </a>
            </header>
            <ul className="event-grid">
              {sorted.map(({ event, settlements }, index) => (
                <li key={event.id} className="event-grid__item" style={{ '--i': Math.min(index, 8) } as CSSProperties}>
                  <EventCard event={event} pending={settlements.length} />
                </li>
              ))}
            </ul>
          </section>
        </div>
      )}

      {(events.length > 0 || friends.length > 0) && (
        <FriendsCard friends={friends} onAdd={onAddFriend} onRename={onRenameFriend} onRemove={onRemoveFriend} />
      )}
    </>
  );
}

function EventCard({ event, pending }: { event: SplitEvent; pending: number }) {
  const sharedExpenses = event.expenses.filter((e) => e.kind !== 'payment');
  const shared = sharedExpenses.length;
  const total = sharedExpenses.reduce((sum, e) => sum + e.amount, 0);
  const shown = event.people.slice(0, 4);
  return (
    <article className="event-card">
      <p className="event-card__type">
        <TypeEmoji type={event.type} size="lg" />
        {eventTypeLabel(event.type)}
      </p>
      <h3 className="event-card__name">
        <a href={routes.event(event.id)} className="stretched-link">
          {event.name}
        </a>
      </h3>
      <p className="event-card__total">
        <Money cents={total} currency={event.currency} />
        <span className="visually-hidden"> spent</span>
      </p>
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
