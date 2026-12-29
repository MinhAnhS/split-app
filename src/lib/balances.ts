import { CURRENCY_CODES, type CurrencyCode } from './money';
import type { Expense } from './types';

/** `from` should pay `to` this many minor units. */
export interface Debt {
  from: string;
  to: string;
  amount: number;
}

export interface CurrencyBalances {
  currency: CurrencyCode;
  /** Everything spent in this currency. */
  total: number;
  /** Each person's own part of the expenses, whoever paid. Adds up to `total`. */
  spent: Record<string, number>;
  /** What each person paid, for themselves and for others. Adds up to `total`. */
  paid: Record<string, number>;
  /** `paid` minus `spent`. Above zero gets money back, below zero owes. */
  net: Record<string, number>;
  /** The fewest payments that clear every balance. */
  debts: Debt[];
}

type Entry = [person: string, net: number];

/** Largest subset search attempted. Above this many unsettled people, see simplifyDebts. */
export const EXACT_LIMIT = 16;

const byId = (a: string, b: string) => (a < b ? -1 : a > b ? 1 : 0);

/** Biggest debtor pays biggest creditor, repeatedly. At most (people - 1) payments. */
function settleLargestFirst(entries: Entry[]): Debt[] {
  const owed = entries.filter(([, n]) => n > 0).map(([id, n]) => ({ id, left: n }));
  const owing = entries.filter(([, n]) => n < 0).map(([id, n]) => ({ id, left: -n }));
  const debts: Debt[] = [];
  const sort = (list: { id: string; left: number }[]) =>
    list.sort((a, b) => b.left - a.left || byId(a.id, b.id));

  while (owed.length && owing.length) {
    sort(owed);
    sort(owing);
    const creditor = owed[0]!;
    const debtor = owing[0]!;
    const amount = Math.min(creditor.left, debtor.left);
    debts.push({ from: debtor.id, to: creditor.id, amount });
    creditor.left -= amount;
    debtor.left -= amount;
    if (!creditor.left) owed.shift();
    if (!debtor.left) owing.shift();
  }
  return debts;
}

/**
 * Splits people into as many circles as possible whose balances cancel out.
 * A circle of n people needs n - 1 payments, so more circles means fewer payments overall.
 * Tries every combination (2^n), which is instant for up to EXACT_LIMIT people.
 */
function splitIntoCircles(entries: Entry[]): Entry[][] {
  const n = entries.length;
  const size = 1 << n;
  const sum = new Float64Array(size);
  const best = new Int8Array(size);
  const last = new Int8Array(size);

  for (let set = 1; set < size; set++) {
    const lowest = 31 - Math.clz32(set & -set);
    sum[set] = sum[set & (set - 1)]! + entries[lowest]![1];
    let most = -1;
    for (let i = 0; i < n; i++) {
      if ((set >> i) & 1 && best[set ^ (1 << i)]! > most) {
        most = best[set ^ (1 << i)]!;
        last[set] = i;
      }
    }
    best[set] = most + (sum[set] === 0 ? 1 : 0);
  }

  const circles: Entry[][] = [];
  let circle: Entry[] = [];
  for (let set = size - 1; set; ) {
    const i = last[set]!;
    circle.push(entries[i]!);
    set ^= 1 << i;
    if (sum[set] === 0) {
      circles.push(circle);
      circle = [];
    }
  }
  return circles;
}

/**
 * The fewest payments that bring every balance to zero. Guarantees:
 * 1. Nobody's overall balance changes.
 * 2. People who owe only pay, and people who are owed only receive.
 * 3. The same balances always give the same payments, whatever order they arrive in.
 *
 * With more than EXACT_LIMIT unsettled people, equal and opposite balances are paired first and
 * the rest is settled largest-first: still correct, but not always the absolute fewest.
 */
export function simplifyDebts(net: Record<string, number>): Debt[] {
  let entries = (Object.entries(net) as Entry[])
    .filter(([, n]) => n !== 0)
    .sort((a, b) => byId(a[0], b[0]));
  if (entries.reduce((sum, [, n]) => sum + n, 0) !== 0) {
    throw new Error('Balances must add up to zero');
  }

  const debts: Debt[] = [];
  if (entries.length > EXACT_LIMIT) {
    const remaining: Entry[] = [];
    for (const entry of entries) {
      const match = remaining.findIndex(([, n]) => n === -entry[1]);
      if (match < 0) remaining.push(entry);
      else debts.push(...settleLargestFirst([entry, remaining.splice(match, 1)[0]!]));
    }
    entries = remaining;
  }

  const circles = entries.length <= EXACT_LIMIT ? splitIntoCircles(entries) : [entries];
  for (const circle of circles) debts.push(...settleLargestFirst(circle));
  return debts.sort((a, b) => b.amount - a.amount || byId(a.from, b.from) || byId(a.to, b.to));
}

/** Totals, balances and simplified debts, one entry per currency used. Never converts. */
export function computeBalances(expenses: Expense[]): CurrencyBalances[] {
  return CURRENCY_CODES.flatMap((currency) => {
    const own = expenses.filter((e) => e.currency === currency);
    if (!own.length) return [];
    const spent: Record<string, number> = {};
    const paid: Record<string, number> = {};
    const net: Record<string, number> = {};
    let total = 0;
    for (const expense of own) {
      total += expense.amount;
      paid[expense.paidBy] = (paid[expense.paidBy] ?? 0) + expense.amount;
      net[expense.paidBy] = (net[expense.paidBy] ?? 0) + expense.amount;
      for (const [person, share] of Object.entries(expense.shares)) {
        spent[person] = (spent[person] ?? 0) + share;
        net[person] = (net[person] ?? 0) - share;
      }
    }
    return [{ currency, total, spent, paid, net, debts: simplifyDebts(net) }];
  });
}

/** People who paid for, or share in, any expense. They cannot be removed from the group. */
export function peopleWithExpenses(expenses: Expense[]): Set<string> {
  return new Set(expenses.flatMap((e) => [e.paidBy, ...Object.keys(e.shares), ...Object.keys(e.split.values)]));
}
