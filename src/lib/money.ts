/** All money is held as whole minor units (cents), so no rounding errors can creep in. */

export const CURRENCIES = {
  EUR: { symbol: '€', decimals: 2 },
  USD: { symbol: '$', decimals: 2 },
  GBP: { symbol: '£', decimals: 2 },
  VND: { symbol: '₫', decimals: 0 },
} as const;

export type CurrencyCode = keyof typeof CURRENCIES;

export const CURRENCY_CODES = Object.keys(CURRENCIES) as CurrencyCode[];

/** Largest amount accepted, in minor units. Keeps sums well inside exact integer range. */
export const MAX_AMOUNT = 999_999_999_999;

const NBSP = '\u00a0';

/** 1234.5 -> "1.234,50". Works on an integer scaled by 10^decimals. */
function formatScaled(value: number, decimals: number, grouped = true): string {
  const digits = String(Math.abs(value)).padStart(decimals + 1, '0');
  const whole = decimals ? digits.slice(0, -decimals) : digits;
  const fraction = decimals ? ',' + digits.slice(-decimals) : '';
  const spaced = grouped ? whole.replace(/\B(?=(\d{3})+$)/g, '.') : whole;
  return (value < 0 ? '-' : '') + spaced + fraction;
}

/** 3990 EUR -> "39,90 €" */
export function formatMoney(minor: number, currency: CurrencyCode): string {
  const { symbol, decimals } = CURRENCIES[currency];
  return formatScaled(minor, decimals) + NBSP + symbol;
}

/** Text for an amount field: 3990 EUR -> "39,90" */
export function amountToInput(minor: number, currency: CurrencyCode): string {
  return formatScaled(minor, CURRENCIES[currency].decimals, false);
}

/** 1250 -> "12,5" (hundredths of a percent, trailing zeros dropped) */
export function formatPercent(hundredths: number): string {
  return formatScaled(hundredths, 2, false).replace(/,?0+$/, '');
}

/**
 * Reads a typed number and returns it scaled by 10^decimals, or null if it is not valid.
 * Accepts a comma or a dot as the decimal mark, and thousands separators:
 * "39,90", "39.90", "1.234,50" and "1,234.50" all work.
 */
export function parseScaled(text: string, decimals: number): number | null {
  const s = text.replace(/[\s\u00a0']/g, '');
  if (!/^\d[\d.,]*$|^[.,]\d+$/.test(s)) return null;

  const marks = s.match(/[.,]/g) ?? [];
  const last = Math.max(s.lastIndexOf(','), s.lastIndexOf('.'));
  let whole = s;
  let fraction = '';

  if (marks.length) {
    const mark = s[last];
    const after = s.slice(last + 1);
    const mixed = marks.some((m) => m !== mark);
    const repeated = marks.filter((m) => m === mark).length > 1;
    // A mark is a thousands separator if it repeats, or if the currency has no decimals.
    const isDecimal = !repeated && decimals > 0 && (mixed || after.length <= decimals);
    if (isDecimal) {
      whole = s.slice(0, last);
      fraction = after;
    }
    if (/[.,]/.test(whole)) {
      // What is left must be properly grouped in threes: "1.234" but not "1.23".
      const separators = new Set(whole.match(/[.,]/g));
      if (separators.size > 1 || !/^\d{1,3}([.,]\d{3})+$/.test(whole)) return null;
      if (isDecimal && separators.has(mark!)) return null;
      whole = whole.replace(/[.,]/g, '');
    }
  }

  if (fraction.length > decimals) return null;
  const value = Number((whole || '0') + fraction.padEnd(decimals, '0'));
  return Number.isSafeInteger(value) && value <= MAX_AMOUNT ? value : null;
}

export function parseMoney(text: string, currency: CurrencyCode): number | null {
  return parseScaled(text, CURRENCIES[currency].decimals);
}

/** "12,5" -> 1250. Percentages above 1000 are treated as typing mistakes. */
export function parsePercent(text: string): number | null {
  const value = parseScaled(text, 2);
  return value !== null && value <= 100_000 ? value : null;
}
