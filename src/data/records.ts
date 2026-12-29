import { peopleWithExpenses } from '../lib/balances';
import { CURRENCY_CODES } from '../lib/money';
import type { Expense, Group } from '../lib/types';
import { StoreError } from './store';

/** One group with its expenses. This is what is stored and saved as a whole. */
export interface GroupRecord {
  group: Group;
  expenses: Expense[];
  /** Goes up with every save of the group or any of its expenses. */
  revision: number;
}

/**
 * The rules for changing a record. Each takes what is stored now (undefined if nothing is) and
 * returns what to store, or throws a StoreError. They change nothing themselves, because the
 * database may run them more than once.
 */
export type Change = (current: GroupRecord | undefined) => GroupRecord;

const now = () => new Date().toISOString();

function checkVersion(current: { version: number } | undefined, basedOn: number) {
  if (!current && basedOn) throw new StoreError('gone');
  if (current && current.version !== basedOn) throw new StoreError('conflict');
}

export const putGroup =
  (group: Group): Change =>
  (current) => {
    checkVersion(current?.group, group.version);
    if (group.people.length < 2) throw new StoreError('failed');
    const expenses = current?.expenses ?? [];
    const stays = new Set(group.people.map((p) => p.id));
    if ([...peopleWithExpenses(expenses)].some((id) => !stays.has(id))) throw new StoreError('person_in_use');
    return {
      group: { ...group, version: group.version + 1, updatedAt: now() },
      expenses,
      revision: (current?.revision ?? 0) + 1,
    };
  };

export const putExpense =
  (expense: Expense): Change =>
  (current) => {
    if (!current) throw new StoreError('gone');
    const old = current.expenses.find((e) => e.id === expense.id);
    checkVersion(old, expense.version);
    if (!isExpenseOf(current.group, expense)) throw new StoreError('failed');
    const saved = { ...expense, version: expense.version + 1, updatedAt: now() };
    return {
      group: { ...current.group, updatedAt: now() },
      expenses: old ? current.expenses.map((e) => (e === old ? saved : e)) : [...current.expenses, saved],
      revision: current.revision + 1,
    };
  };

export const dropExpense =
  (id: string): Change =>
  (current) => {
    if (!current) throw new StoreError('gone');
    return {
      group: { ...current.group, updatedAt: now() },
      expenses: current.expenses.filter((e) => e.id !== id),
      revision: current.revision + 1,
    };
  };

const isText = (value: unknown): value is string => typeof value === 'string' && value.trim() !== '';
const isCount = (value: unknown): value is number => Number.isSafeInteger(value) && (value as number) >= 0;
const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

export function isPeople(value: unknown): value is Group['people'] {
  return (
    Array.isArray(value) &&
    value.length > 0 &&
    value.every((p) => isRecord(p) && isText(p.id) && isText(p.name)) &&
    new Set(value.map((p) => p.id)).size === value.length
  );
}

/**
 * True if an expense is complete, belongs to the group and its shares add up. Checked before
 * saving and after loading, so wrong data from anywhere can never upset the balances.
 */
export function isExpenseOf(group: Group, value: unknown): value is Expense {
  if (!isRecord(value) || !isRecord(value.split) || !isRecord(value.split.values) || !isRecord(value.shares)) return false;
  const { split, shares } = value;
  const values = split.values as Record<string, unknown>;
  const people = new Set(group.people.map((p) => p.id));
  const parts = Object.values(shares);
  return (
    isText(value.id) &&
    value.groupId === group.id &&
    isText(value.title) &&
    CURRENCY_CODES.some((code) => code === value.currency) &&
    isCount(value.amount) &&
    value.amount > 0 &&
    isText(value.date) &&
    !Number.isNaN(Date.parse(value.date)) &&
    ['equal', 'exact', 'percent'].some((method) => method === split.method) &&
    [value.paidBy, ...Object.keys(shares), ...Object.keys(values)].every((id) => people.has(id as string)) &&
    [...parts, ...Object.values(values)].every(isCount) &&
    (parts as number[]).reduce((sum, n) => sum + n, 0) === value.amount
  );
}
