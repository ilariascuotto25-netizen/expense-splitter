import { eventTypeEmoji } from '../lib/events';
import type { EventType } from '../lib/types';

interface Props {
  type: EventType;
  size?: 'md' | 'lg' | 'xl';
}

/** The group type's emoji. Decorative: the type is always written next to it. */
export function TypeEmoji({ type, size = 'md' }: Props) {
  return (
    <span className={`type-emoji type-emoji--${size}`} aria-hidden="true">
      {eventTypeEmoji(type)}
    </span>
  );
}
