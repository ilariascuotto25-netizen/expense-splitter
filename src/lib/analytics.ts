import type { Route } from './router';

type Payload = Record<string, unknown>;
type Umami = { track: (build: (defaults: Payload) => Payload) => void };

const PAGES: Record<Route['name'], { url: string; title: string }> = {
  home: { url: '/', title: 'Home' },
  new: { url: '/new', title: 'New group' },
  settle: { url: '/settle', title: 'Settle up' },
  feedback: { url: '/feedback', title: 'Feedback' },
  account: { url: '/account', title: 'Account' },
  admin: { url: '/admin', title: 'Admin' },
  profile: { url: '/profile', title: 'Profile' },
  // Every group counts as one page: its id and name never leave the browser.
  event: { url: '/group', title: 'Group' },
};

/** The page Umami records for a route. */
export function pageFor(route: Route) {
  return PAGES[route.name];
}

/**
 * Counts a page view in Umami. The app changes pages with #/ addresses, which
 * Umami doesn't notice on its own, so the app reports each one. Does nothing
 * when the script is blocked or on other domains (see data-domains in index.html).
 */
export function trackPage(route: Route) {
  const { url, title } = pageFor(route);
  const send = () => (window as Window & { umami?: Umami }).umami?.track((defaults) => ({ ...defaults, url, title }));
  if ((window as Window & { umami?: Umami }).umami) {
    send();
    return;
  }
  // The script loads with defer, so on the first page it may not be ready yet.
  document.querySelector('script[data-website-id]')?.addEventListener('load', send, { once: true });
}
