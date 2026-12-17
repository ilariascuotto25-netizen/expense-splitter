import { describe, expect, it } from 'vitest';
import { HOME_TITLE, parseHash, routes, titleFor } from './router';

describe('parseHash', () => {
  it('maps hashes to routes', () => {
    expect(parseHash('')).toEqual({ name: 'home' });
    expect(parseHash('#/')).toEqual({ name: 'home' });
    expect(parseHash('#/new')).toEqual({ name: 'new' });
    expect(parseHash('#/settle')).toEqual({ name: 'settle' });
    expect(parseHash(routes.feedback)).toEqual({ name: 'feedback' });
    expect(parseHash(routes.account)).toEqual({ name: 'account' });
    expect(parseHash(routes.admin)).toEqual({ name: 'admin' });
    expect(parseHash(routes.profile)).toEqual({ name: 'profile' });
    expect(parseHash(routes.event('abc-123'))).toEqual({ name: 'event', id: 'abc-123' });
    expect(routes.event('abc')).toBe('#/group/abc');
    expect(parseHash('#/event/old-link')).toEqual({ name: 'event', id: 'old-link' });
    expect(parseHash('#/nope/really')).toEqual({ name: 'home' });
  });
});

describe('titleFor', () => {
  it('names each page for the browser tab', () => {
    expect(titleFor({ name: 'home' })).toBe(HOME_TITLE);
    expect(titleFor({ name: 'settle' })).toBe('Settle up · Splitzy');
    expect(titleFor({ name: 'event', id: 'g1' }, 'Ski weekend')).toBe('Ski weekend · Splitzy');
    expect(titleFor({ name: 'event', id: 'gone' })).toBe('Group not found · Splitzy');
  });
});
