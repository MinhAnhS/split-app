import type { CurrencyCode } from './money';

export interface Person {
  id: string;
  name: string;
  /** How to pay them back, in their own words: a phone number, a user name. Missing if not filled in. */
  payment?: string;
}

export interface Group {
  id: string;
  name: string;
  people: Person[];
  /** ISO timestamps. updatedAt also moves when an expense in the group changes. */
  createdAt: string;
  updatedAt: string;
  /** Goes up with every change to the name or people. 0 means not saved yet. */
  version: number;
}

export type SplitMethod = 'equal' | 'exact' | 'percent';

/**
 * How the user asked for the expense to be split. Kept so the form can be reopened as it was left.
 * - equal:   `values` is 1 for every included person
 * - exact:   `values` is an amount in minor units (cents)
 * - percent: `values` is hundredths of a percent (12.5% = 1250)
 */
export interface Split {
  method: SplitMethod;
  values: Record<string, number>;
}

export interface Expense {
  id: string;
  groupId: string;
  title: string;
  currency: CurrencyCode;
  /** Minor units: cents for EUR, whole dong for VND. Never a decimal number. */
  amount: number;
  /** Local date and time as entered, "YYYY-MM-DDTHH:mm". */
  date: string;
  paidBy: string;
  split: Split;
  /** Final share per person in minor units. Always adds up to `amount`. */
  shares: Record<string, number>;
  updatedAt: string;
  /** Goes up with every change. 0 means not saved yet. */
  version: number;
}
