import { describe, expect, it } from 'vitest';
import { parseHash, routes } from './router';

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
