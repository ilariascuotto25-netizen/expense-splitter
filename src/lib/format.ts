import type { Currency } from './types';

const formatters = new Map<Currency, Intl.NumberFormat>();

export function formatMoney(cents: number, currency: Currency): string {
  let f = formatters.get(currency);
  if (!f) {
    f = new Intl.NumberFormat(undefined, { style: 'currency', currency });
    formatters.set(currency, f);
  }
  return f.format(cents / 100);
}

/**
 * Split a formatted amount into the main part and the cents, so the cents can be styled
 * smaller. "€ 156,00" → { main: "€ 156", cents: ",00" }. A symbol after the number
 * (as in "156,00 €") stays in the cents part, so the text still reads in order.
 */
export function moneyParts(cents: number, currency: Currency): { main: string; cents: string } {
  formatMoney(cents, currency);
  const parts = formatters.get(currency)!.formatToParts(cents / 100);
  const i = parts.findIndex((p) => p.type === 'decimal');
  if (i === -1) return { main: parts.map((p) => p.value).join(''), cents: '' };
  return {
    main: parts.slice(0, i).map((p) => p.value).join(''),
    cents: parts.slice(i).map((p) => p.value).join(''),
  };
}

/** Parse user input like "12.50" or "12,50" into cents. Returns null if invalid. */
export function parseAmount(input: string): number | null {
  const normalized = input.trim().replace(/\s/g, '').replace(',', '.');
  if (!/^\d+(\.\d{0,2})?$/.test(normalized)) return null;
  const cents = Math.round(parseFloat(normalized) * 100);
  return cents > 0 ? cents : null;
}

export function formatDate(iso: string): string {
  const d = new Date(`${iso}T00:00:00`);
  return d.toLocaleDateString(undefined, { day: 'numeric', month: 'short' });
}

export function todayISO(): string {
  const d = new Date();
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

export const CURRENCIES: { code: Currency; symbol: string; name: string }[] = [
  { code: 'EUR', symbol: '€', name: 'Euro' },
  { code: 'USD', symbol: '$', name: 'US dollar' },
  { code: 'GBP', symbol: '£', name: 'British pound' },
];

export function currencySymbol(code: Currency): string {
  return CURRENCIES.find((c) => c.code === code)?.symbol ?? code;
}
