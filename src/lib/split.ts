import type { Split } from './types';

/** 100% in hundredths of a percent. */
export const FULL_PERCENT = 10_000;

/** Stable number from a text, used to rotate who gets the leftover cents. */
export function seedFrom(text: string): number {
  let hash = 2166136261;
  for (let i = 0; i < text.length; i++) {
    hash = Math.imul(hash ^ text.charCodeAt(i), 16777619);
  }
  return hash >>> 0;
}

/**
 * Divides `amount` in proportion to `weights` so that the parts add up exactly.
 * Everyone first gets their share rounded down. The leftover cents then go to whoever lost
 * most in the rounding; ties are broken by position, starting at a point set by `seed`, so the
 * same person does not always pay the extra cent.
 */
export function divide(amount: number, weights: number[], seed: number): number[] {
  const total = weights.reduce((sum, w) => sum + w, 0);
  if (total <= 0) return weights.map(() => 0);

  const T = BigInt(total);
  const parts = weights.map((weight, index) => {
    const exact = BigInt(amount) * BigInt(weight);
    return { index, share: Number(exact / T), lost: exact % T };
  });
  let left = amount - parts.reduce((sum, p) => sum + p.share, 0);

  const count = weights.length;
  const turn = (index: number) => (index - (seed % count) + count) % count;
  const order = [...parts].sort((a, b) =>
    a.lost === b.lost ? turn(a.index) - turn(b.index) : a.lost > b.lost ? -1 : 1,
  );
  for (const part of order) {
    if (left <= 0) break;
    if (part.lost === 0n) continue;
    part.share += 1;
    left -= 1;
  }
  return parts.map((p) => p.share);
}

/** People who take part in the split, in the group's order. */
export function includedPeople(split: Split, peopleIds: string[]): string[] {
  return peopleIds.filter((id) => (split.values[id] ?? 0) > 0);
}

/** What has been handed out so far, and what it should add up to. */
export function splitProgress(split: Split, amount: number): { used: number; target: number } {
  const used = Object.values(split.values).reduce((sum, v) => sum + v, 0);
  if (split.method === 'exact') return { used, target: amount };
  if (split.method === 'percent') return { used, target: FULL_PERCENT };
  return { used, target: used };
}

export function isSplitComplete(split: Split, amount: number): boolean {
  const { used, target } = splitProgress(split, amount);
  return used > 0 && used === target;
}

/** Final share per person. Returns null while the split does not add up. */
export function computeShares(
  split: Split,
  amount: number,
  peopleIds: string[],
  seedText: string,
): Record<string, number> | null {
  if (amount <= 0 || !isSplitComplete(split, amount)) return null;
  const ids = includedPeople(split, peopleIds);
  if (!ids.length) return null;
  const weights = ids.map((id) => (split.method === 'equal' ? 1 : split.values[id]!));
  const parts = split.method === 'exact' ? weights : divide(amount, weights, seedFrom(seedText));
  if (parts.reduce((sum, p) => sum + p, 0) !== amount) return null;
  return Object.fromEntries(ids.map((id, i) => [id, parts[i]!]));
}
