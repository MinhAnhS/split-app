import { formatFull } from './dates';
import { formatMoney, formatPercent, type CurrencyCode } from './money';
import type { Expense, Group, Person, SplitMethod } from './types';

/**
 * The logs of a group: one entry per save. An entry keeps facts, not sentences, so the wording
 * below can be improved later and then also applies to older entries.
 */
export interface LogEntry {
  /** Order in which things happened. */
  id: number;
  /** ISO timestamp. */
  at: string;
  /** Which expense this is about, with its name at that time. Missing if it is about the group itself. */
  expense?: { id: string; title: string };
  /** Missing if it was created. Otherwise only what is different afterwards. */
  before?: Facts;
  /** Missing if it was deleted. */
  after?: Facts;
}

export type LogFacts = Omit<LogEntry, 'id' | 'at'>;

/** People are kept by name, because someone can be renamed or removed later. */
interface Facts {
  name?: string;
  amount?: { minor: number; currency: CurrencyCode };
  paidBy?: string;
  date?: string;
  split?: SplitFacts;
  /** Only for a group. After a change: only the people who are different. */
  people?: { id: string; name: string }[];
  /**
   * Only for a group: whose payment info was added, changed or removed. Never the info itself,
   * because logs cannot be erased and it is often a phone number.
   */
  payment?: [name: string, change: 'added' | 'changed' | 'removed'][];
}

interface SplitFacts {
  method: SplitMethod;
  /** Each person with what was entered for them, as in `Split`. */
  parts: [name: string, value: number][];
  /** Only for exact amounts. */
  currency?: CurrencyCode;
  /** The whole group takes part. */
  everyone: boolean;
}

interface State {
  group: Group;
  expenses: Expense[];
}

/* ---------- Finding out what changed ---------- */

const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);

function expenseFacts(expense: Expense, people: Person[]): Facts {
  const { title, amount, currency, date, split } = expense;
  const included = people.filter((p) => split.values[p.id]);
  return {
    name: title,
    amount: { minor: amount, currency },
    paidBy: people.find((p) => p.id === expense.paidBy)?.name ?? '',
    date,
    split: {
      method: split.method,
      parts: included.map((p) => [p.name, split.values[p.id]!]),
      ...(split.method === 'exact' && { currency }),
      everyone: included.length === people.length,
    },
  };
}

/** Leaves only what differs. Null if nothing does. */
function difference(before: Facts, after: Facts): { before: Facts; after: Facts } | null {
  const keys = (Object.keys(after) as (keyof Facts)[]).filter((key) => !same(before[key], after[key]));
  const pick = (facts: Facts) => Object.fromEntries(keys.map((key) => [key, facts[key]])) as Facts;
  return keys.length ? { before: pick(before), after: pick(after) } : null;
}

function paymentChanges(before: Person[], after: Person[]): NonNullable<Facts['payment']> {
  return after.flatMap(({ id, name, payment }) => {
    const was = before.find((p) => p.id === id)?.payment;
    return was === payment ? [] : [[name, !was ? 'added' : payment ? 'changed' : 'removed']];
  });
}

/** What one save changed, or null if everything is still the same. A save changes the group or one expense, never both. */
export function findChange(before: State | undefined, after: State): LogFacts | null {
  const { group } = after;
  const payment = paymentChanges(before?.group.people ?? [], group.people);
  const paid = payment.length > 0 && { payment };
  const named = (people: Person[]) => people.map(({ id, name }) => ({ id, name }));
  if (!before) return { after: { name: group.name, people: named(group.people), ...paid } };

  const old = new Map(before.expenses.map((e) => [e.id, e]));
  for (const expense of after.expenses) {
    const was = old.get(expense.id);
    old.delete(expense.id);
    if (was === expense) continue;
    const now = expenseFacts(expense, group.people);
    const about = { expense: { id: expense.id, title: expense.title } };
    if (!was) return { ...about, after: now };
    const changed = difference(expenseFacts(was, group.people), now);
    if (changed) return { ...about, ...changed };
  }
  for (const gone of old.values()) {
    return { expense: { id: gone.id, title: gone.title }, before: expenseFacts(gone, group.people) };
  }

  const others = (list: Person[], than: Person[]) => named(list).filter((p) => !named(than).some((o) => same(o, p)));
  const found = difference(
    { name: before.group.name, people: others(before.group.people, group.people) },
    { name: group.name, people: others(group.people, before.group.people) },
  );
  return paid ? { before: found?.before ?? {}, after: { ...found?.after, ...paid } } : found;
}

/* ---------- The text people read ---------- */

const quote = (text: string) => `“${text}”`;
/** Keeps a name, or a name and its amount, together on one line. */
const tie = (text: string) => text.replaceAll(' ', '\u00a0');
/** Ends a sentence, also after a name like "Duy C.". */
const stop = (text: string) => (text.endsWith('.') ? text : `${text}.`);
function list(names: string[]): string {
  const items = names.map(tie);
  return items.length < 2 ? items.join('') : `${items.slice(0, -1).join(', ')} and ${items.at(-1)}`;
}
const money = ({ minor, currency }: NonNullable<Facts['amount']>) => formatMoney(minor, currency);

function splitText({ method, parts, currency, everyone }: SplitFacts): string {
  if (method === 'equal') {
    const names = parts.map(([name]) => name);
    if (names.length === 1) return `only for ${list(names)}`;
    return `split equally between ${everyone ? `everyone ${tie(`(${names.length} people)`)}` : list(names)}`;
  }
  const value = (n: number) => (method === 'exact' ? formatMoney(n, currency!) : `${formatPercent(n)}%`);
  const each = parts.map(([name, n]) => tie(`${name} ${value(n)}`)).join(', ');
  return `split by ${method === 'exact' ? 'exact amounts' : 'percentage'}: ${each}`;
}

function expenseChanges(before: Facts, after: Facts): string[] {
  const text: string[] = [];
  if (after.name) text.push(`Name changed from ${quote(before.name!)} to ${quote(after.name)}.`);
  if (after.amount) text.push(`Amount changed from ${money(before.amount!)} to ${money(after.amount)}.`);
  if (after.paidBy) text.push(stop(`Paid by ${tie(after.paidBy)} instead of ${tie(before.paidBy!)}`));
  if (after.date) text.push(`Time changed from ${formatFull(before.date!)} to ${formatFull(after.date)}.`);
  if (after.split) {
    if (after.split.method === 'equal' && before.split!.method === 'equal') {
      const [was, now] = [before.split!, after.split].map((s) => s.parts.map(([name]) => name)) as [string[], string[]];
      const added = now.filter((name) => !was.includes(name));
      const removed = was.filter((name) => !now.includes(name));
      if (added.length) text.push(`Added ${list(added)} to the split.`);
      if (removed.length) text.push(`Removed ${list(removed)} from the split.`);
    } else {
      text.push(stop(`Now ${splitText(after.split)}`));
    }
  }
  return text;
}

function paymentText(payment: Facts['payment'] = []): string[] {
  return (['added', 'changed', 'removed'] as const).flatMap((change) => {
    const names = payment.filter(([, c]) => c === change).map(([name]) => name);
    return names.length ? [stop(`Payment info ${change} for ${list(names)}`)] : [];
  });
}

function groupChanges(before: Facts, after: Facts): string[] {
  const text: string[] = [];
  if (after.name) text.push(`Group name changed from ${quote(before.name!)} to ${quote(after.name)}.`);
  const [was, now] = [before.people ?? [], after.people ?? []];
  const names = (people: typeof was, not: typeof was) => people.filter((p) => !not.some((o) => o.id === p.id)).map((p) => p.name);
  const added = names(now, was);
  const removed = names(was, now);
  if (added.length) text.push(stop(`Added ${list(added)}`));
  if (removed.length) text.push(stop(`Removed ${list(removed)}`));
  for (const person of now) {
    const old = was.find((p) => p.id === person.id);
    if (old) text.push(stop(`Renamed ${tie(old.name)} to ${tie(person.name)}`));
  }
  return [...text, ...paymentText(after.payment)];
}

/** One entry as a text. `inGroup`: listed among everything else, so say which expense it is about. */
export function logText({ expense, before, after }: LogFacts, inGroup: boolean): string {
  if (!expense) {
    if (!before) {
      const created = `Group ${quote(after!.name!)} created with ${list(after!.people!.map((p) => p.name))}`;
      return [stop(created), ...paymentText(after!.payment)].join(' ');
    }
    return groupChanges(before, after!).join(' ');
  }
  const name = `Expense ${quote(expense.title)}`;
  if (!before || !after) {
    const { paidBy, amount, split } = (after ?? before)!;
    return `${name} ${after ? 'created' : 'deleted'}. ${tie(paidBy!)} ${after ? 'paid' : 'had paid'} ${money(amount!)}, ${stop(splitText(split!))}`;
  }
  return [...(inGroup ? [`${name} updated.`] : []), ...expenseChanges(before, after)].join(' ');
}

/** Reads a stored entry. Null if it is not correct, so one bad entry cannot break the page. */
export function readEntry(id: number, at: string, text: unknown): LogEntry | null {
  try {
    const { expense, before, after } = JSON.parse(String(text)) as LogFacts;
    const entry = { id, at, expense, before, after };
    return logText(entry, true) ? entry : null;
  } catch {
    return null;
  }
}
