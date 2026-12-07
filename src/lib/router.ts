import { useEffect, useState } from 'react';

export type Route = { name: 'home' } | { name: 'new' } | { name: 'settle' } | { name: 'event'; id: string };

/** Hash routes work on GitHub Pages without any server configuration. */
export function parseHash(hash: string): Route {
  const path = hash.replace(/^#/, '');
  if (path === '/new') return { name: 'new' };
  if (path === '/settle') return { name: 'settle' };
  const match = path.match(/^\/event\/([^/]+)$/);
  if (match) return { name: 'event', id: decodeURIComponent(match[1]) };
  return { name: 'home' };
}

export const routes = {
  home: '#/',
  new: '#/new',
  settle: '#/settle',
  event: (id: string) => `#/event/${encodeURIComponent(id)}`,
};

export function navigate(href: string) {
  window.location.hash = href.replace(/^#/, '');
}

export function useRoute(): Route {
  const [route, setRoute] = useState(() => parseHash(window.location.hash));
  useEffect(() => {
    const onChange = () => setRoute(parseHash(window.location.hash));
    window.addEventListener('hashchange', onChange);
    return () => window.removeEventListener('hashchange', onChange);
  }, []);
  return route;
}
