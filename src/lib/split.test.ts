import { describe, expect, it } from 'vitest';
import { computeShares, divide, isSplitComplete } from './split';
import type { Split } from './types';

const people = ['a', 'b', 'c', 'd'];
const sum = (o: Record<string, number>) => Object.values(o).reduce((x, y) => x + y, 0);

describe('equal split', () => {
  it('divides evenly between the chosen people only', () => {
    const split: Split = { method: 'equal', values: { a: 1, c: 1 } };
    expect(computeShares(split, 1000, people, 'x')).toEqual({ a: 500, c: 500 });
  });
  it('hands out leftover cents one at a time', () => {
    const shares = computeShares({ method: 'equal', values: { a: 1, b: 1, c: 1 } }, 1000, people, 'x')!;
    expect(Object.values(shares).sort()).toEqual([333, 333, 334]);
  });
  it('does not always give the extra cent to the same person', () => {
    const lucky = new Set(
      Array.from({ length: 30 }, (_, i) => divide(1000, [1, 1, 1], i).indexOf(334)),
    );
    expect(lucky.size).toBe(3);
  });
});

describe('exact amounts', () => {
  it('needs to match the total', () => {
    const split: Split = { method: 'exact', values: { a: 700, b: 300 } };
    expect(computeShares(split, 1000, people, 'x')).toEqual({ a: 700, b: 300 });
    expect(computeShares(split, 1001, people, 'x')).toBeNull();
    expect(computeShares(split, 999, people, 'x')).toBeNull();
  });
});

describe('percentages', () => {
  it('needs to reach exactly 100%', () => {
    expect(isSplitComplete({ method: 'percent', values: { a: 5000, b: 4999 } }, 1000)).toBe(false);
    expect(isSplitComplete({ method: 'percent', values: { a: 5000, b: 5001 } }, 1000)).toBe(false);
    expect(computeShares({ method: 'percent', values: { a: 7500, b: 2500 } }, 1000, people, 'x')).toEqual({ a: 750, b: 250 });
  });
});

it('always adds up to the total, for random splits', () => {
  for (let run = 0; run < 3000; run++) {
    const amount = 1 + Math.floor(Math.random() * 1_000_000_000);
    const weights = people.map(() => 1 + Math.floor(Math.random() * 5000));
    const parts = divide(amount, weights, run);
    const total = weights.reduce((x, y) => x + y, 0);
    expect(parts.reduce((x, y) => x + y, 0)).toBe(amount);
    parts.forEach((p, i) => expect(Math.abs(p - (amount * weights[i]!) / total)).toBeLessThan(1.001));
  }
});

it('gives nothing when there is no amount or nobody is chosen', () => {
  expect(computeShares({ method: 'equal', values: { a: 1 } }, 0, people, 'x')).toBeNull();
  expect(computeShares({ method: 'equal', values: {} }, 100, people, 'x')).toBeNull();
  expect(sum(computeShares({ method: 'equal', values: { a: 1 } }, 1, people, 'x')!)).toBe(1);
});
