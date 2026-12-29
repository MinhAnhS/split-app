import { describe, expect, it } from 'vitest';
import { computeBalances, EXACT_LIMIT, simplifyDebts, type Debt } from './balances';
import type { CurrencyCode } from './money';
import { computeShares } from './split';
import type { Expense } from './types';

let count = 0;
function expense(paidBy: string, amount: number, people: string[], currency: CurrencyCode = 'EUR'): Expense {
  const id = `e${count++}`;
  const split = { method: 'equal' as const, values: Object.fromEntries(people.map((p) => [p, 1])) };
  return {
    id, groupId: 'g', title: '', currency, amount, date: '2026-12-28T12:00', paidBy, split,
    shares: computeShares(split, amount, people, id)!, updatedAt: '', version: 1,
  };
}

/** Checks the promises made in the simplifyDebts comment. */
function check(net: Record<string, number>, debts: Debt[]) {
  const left = { ...net };
  for (const { from, to, amount } of debts) {
    expect(amount).toBeGreaterThan(0);
    expect(net[from]).toBeLessThan(0);
    expect(net[to]).toBeGreaterThan(0);
    left[from]! += amount;
    left[to]! -= amount;
  }
  expect(Object.values(left).every((n) => n === 0)).toBe(true);
}

/** Independent, slow way to find the fewest payments: try every possible pairing. */
function fewestPayments(balances: number[]): number {
  const list = balances.filter(Boolean);
  const from = (i: number): number => {
    while (i < list.length && !list[i]) i++;
    if (i >= list.length) return 0;
    let fewest = Infinity;
    for (let j = i + 1; j < list.length; j++) {
      if (list[i]! * list[j]! < 0) {
        list[j]! += list[i]!;
        fewest = Math.min(fewest, 1 + from(i + 1));
        list[j]! -= list[i]!;
      }
    }
    return fewest;
  };
  return from(0);
}

const random = (n: number) => Math.floor(Math.random() * n);

describe('simplifyDebts', () => {
  it('skips the middle person', () => {
    // Anna owes Bob 20, Bob owes Cara 20.
    expect(simplifyDebts({ anna: -2000, bob: 0, cara: 2000 })).toEqual([{ from: 'anna', to: 'cara', amount: 2000 }]);
  });

  it('turns the 7 direct debts of the documented example into 4 payments', () => {
    const [eur] = computeBalances([
      expense('mia', 10000, ['mia', 'dan', 'vic', 'leo', 'bo']),
      expense('dan', 6000, ['dan', 'vic', 'leo']),
      expense('vic', 3000, ['mia', 'vic']),
      expense('leo', 2000, ['bo', 'leo']),
    ]);
    expect(eur!.net).toEqual({ mia: 6500, dan: 2000, vic: -2500, leo: -3000, bo: -3000 });
    expect(eur!.debts).toEqual([
      { from: 'bo', to: 'mia', amount: 3000 },
      { from: 'leo', to: 'mia', amount: 3000 },
      { from: 'vic', to: 'dan', amount: 2000 },
      { from: 'vic', to: 'mia', amount: 500 },
    ]);
  });

  it('beats the common largest-first shortcut', () => {
    // Largest-first needs 4 payments here; two separate circles need only 3.
    const net = { a: 600, b: 500, c: -500, d: -300, e: -300 };
    const debts = simplifyDebts(net);
    check(net, debts);
    expect(debts).toHaveLength(3);
  });

  it('is always correct and minimal, for random groups', () => {
    for (let run = 0; run < 1500; run++) {
      const people = [...'abcdefgh'].slice(0, 2 + random(6));
      const expenses = Array.from({ length: 1 + random(8) }, () => {
        const who = people.filter(() => Math.random() < 0.6);
        return expense(people[random(people.length)]!, 1 + random(20) * (random(2) ? 500 : 333), who.length ? who : people);
      });
      for (const { net, debts } of computeBalances(expenses)) {
        check(net, debts);
        expect(debts).toHaveLength(fewestPayments(Object.values(net)));
      }
    }
  });

  it('gives the same answer whatever the order', () => {
    const net = { a: 600, b: 500, c: -400, d: -400, e: -300 };
    const reversed = Object.fromEntries(Object.entries(net).reverse());
    expect(simplifyDebts(reversed)).toEqual(simplifyDebts(net));
  });

  it('stays correct and quick for very large groups', () => {
    for (const size of [EXACT_LIMIT, EXACT_LIMIT + 1, 60]) {
      const net: Record<string, number> = {};
      let total = 0;
      for (let i = 1; i < size; i++) total += net[`p${i}`] = random(20000) - 10000 || 1;
      net.p0 = -total;
      const start = performance.now();
      const debts = simplifyDebts(net);
      expect(performance.now() - start).toBeLessThan(500);
      check(net, debts);
      expect(debts.length).toBeLessThan(size);
    }
  });

  it('refuses balances that do not cancel out', () => {
    expect(() => simplifyDebts({ a: 1 })).toThrow();
  });
});

it('keeps what everyone paid apart from their own share', () => {
  const [eur] = computeBalances([expense('a', 5000, ['a', 'b', 'c', 'd', 'e']), expense('b', 600, ['a', 'b'])]);
  expect(eur!.spent).toEqual({ a: 1300, b: 1300, c: 1000, d: 1000, e: 1000 });
  expect(eur!.paid).toEqual({ a: 5000, b: 600 });
  expect(eur!.net).toMatchObject({ a: 3700, b: -700 });
});

describe('several currencies', () => {
  it('keeps every currency apart', () => {
    const result = computeBalances([
      expense('a', 1000, ['a', 'b']),
      expense('b', 1000, ['a', 'b'], 'USD'),
      expense('b', 100000, ['a', 'b'], 'VND'),
    ]);
    expect(result.map((r) => [r.currency, r.total, r.debts])).toEqual([
      ['EUR', 1000, [{ from: 'b', to: 'a', amount: 500 }]],
      ['USD', 1000, [{ from: 'a', to: 'b', amount: 500 }]],
      ['VND', 100000, [{ from: 'a', to: 'b', amount: 50000 }]],
    ]);
  });
  it('has nothing to show without expenses', () => expect(computeBalances([])).toEqual([]));
});
