import { describe, expect, it } from 'vitest';
import { pageFor } from './analytics';

describe('pageFor', () => {
  it('names each page without ids', () => {
    expect(pageFor({ name: 'home' })).toEqual({ url: '/', title: 'Home' });
    expect(pageFor({ name: 'event', id: 'abc123' })).toEqual({ url: '/group', title: 'Group' });
  });
});
