import { initials } from '../lib/people';
import type { Person } from '../lib/types';

interface Props {
  person: Person;
  size?: 'sm' | 'md';
}

export function Avatar({ person, size = 'md' }: Props) {
  return (
    <span className={`avatar avatar--${size}`} aria-hidden="true">
      {initials(person.name)}
    </span>
  );
}
