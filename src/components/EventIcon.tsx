import type { EventType } from '../lib/types';

const PATHS: Record<EventType, string> = {
  trip: 'M7 6V4.5A1.5 1.5 0 0 1 8.5 3h3A1.5 1.5 0 0 1 13 4.5V6M3.5 6h13a1 1 0 0 1 1 1v8.5a1 1 0 0 1-1 1h-13a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1ZM7 6v10.5M13 6v10.5',
  household: 'M3 9.5 10 3.5l7 6M5 8v8.5h10V8M8.5 16.5v-4.5h3v4.5',
  'night-out': 'M4 4h12l-6 7-6-7ZM10 11v5.5M6.5 16.5h7M6 6.5h8',
  dinner: 'M6 3v4.5a2 2 0 0 0 4 0V3M8 3v14M14.5 17V3c-1.8.8-2.5 3-2.5 5.5S12.7 11 14.5 11',
  other: 'M5 5h3.5v3.5H5zM11.5 5H15v3.5h-3.5zM5 11.5h3.5V15H5zM11.5 11.5H15V15h-3.5z',
};

interface Props {
  type: EventType;
  size?: number;
}

export function EventIcon({ type, size = 20 }: Props) {
  return (
    <svg viewBox="0 0 20 20" width={size} height={size} aria-hidden="true" className="event-icon">
      <path
        d={PATHS[type]}
        fill="none"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}
