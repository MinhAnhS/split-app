import { Timestamp } from 'firebase/firestore';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { findChange, logText, type LogEntry } from '../lib/logs';
import { computeShares } from '../lib/split';
import type { Expense, Group, Split } from '../lib/types';
import { changedExpenses, fromDocument, logsFromDocument, peopleFields, reasonFor } from './firebase';
import { putExpense, putGroup, type GroupRecord } from './records';
import { createSharedStore, type Remote } from './sharedStore';
import { failReason, StoreError } from './store';

/**
 * A stand-in for the online database. Like Firestore, it runs a change again when someone else
 * saved in between. Two stores on one cloud stand for two phones.
 */
let cloud: Map<string, GroupRecord>;
let logs: Map<string, LogEntry[]>;
let phones: { report: () => void; lose: () => void }[];
let online: boolean;
/** While true, phones do not hear about changes yet. */
let silent: boolean;

const tick = () => new Promise<void>((done) => setTimeout(done, 0));
const everyone = () => [...cloud.values()];
const report = () => !silent && phones.forEach((p) => p.report());

const remote: Remote = {
  watch(onRecords, onLost) {
    const p = { report: () => (online ? onRecords(structuredClone(everyone())) : onLost()), lose: onLost };
    phones.push(p);
    p.report();
  },
  async change(id, change) {
    for (;;) {
      if (!online) throw new StoreError('offline');
      const before = cloud.get(id);
      const after = change ? change(structuredClone(before)) : null;
      await tick();
      if (cloud.get(id) !== before) continue;
      if (after) cloud.set(id, structuredClone(after));
      else cloud.delete(id);
      const changed = after && findChange(before, after);
      if (!after) logs.delete(id);
      else if (changed) logs.set(id, [{ id: after.revision, at: '', ...changed }, ...(logs.get(id) ?? [])]);
      report();
      return after;
    }
  },
  watchLogs(id, onLogs) {
    onLogs(online ? (logs.get(id) ?? []) : null);
    return () => {};
  },
};

function memory(): Storage {
  const values = new Map<string, string>();
  return {
    getItem: (key: string) => values.get(key) ?? null,
    setItem: (key: string, value: string) => void values.set(key, value),
  } as unknown as Storage;
}

const phone = (storage = memory()) => createSharedStore(remote, storage);

const group = (change: Partial<Group> = {}): Group => ({
  id: 'trip', name: 'Trip', createdAt: '', updatedAt: '', version: 0,
  people: ['ann', 'bo', 'cy'].map((id) => ({ id, name: id })), ...change,
});

const equal = (...people: string[]): Split => ({ method: 'equal', values: Object.fromEntries(people.map((p) => [p, 1])) });

function expense(change: Partial<Expense> = {}): Expense {
  const split = change.split ?? equal('ann', 'bo');
  const amount = change.amount ?? 1001;
  return {
    id: 'e1', groupId: 'trip', title: 'Lunch', currency: 'EUR', amount, date: '2026-12-28T12:00', paidBy: 'ann',
    split, shares: computeShares(split, amount, ['ann', 'bo', 'cy'], 'e1') ?? {}, updatedAt: '', version: 0, ...change,
  };
}

const failure = (work: Promise<unknown>) => work.then(() => 'saved', failReason);

beforeEach(() => {
  cloud = new Map();
  logs = new Map();
  phones = [];
  online = true;
  silent = false;
});

describe('two phones', () => {
  it('see each other’s groups and expenses', async () => {
    const [a, b] = [phone(), phone()];
    await a.saveGroup(group());
    await a.saveExpense(expense());
    expect(b.getData()).toEqual(a.getData());
    expect(b.getData().groups[0]).toMatchObject({ name: 'Trip', version: 1 });
    expect(b.getData().expenses[0]).toMatchObject({ title: 'Lunch', version: 1 });
    await b.deleteExpense('e1');
    expect(a.getData().expenses).toEqual([]);
    await b.deleteGroup('trip');
    expect(a.getData()).toEqual({ groups: [], expenses: [] });
  });

  it('are told when both changed the same expense, and can then choose', async () => {
    const [a, b] = [phone(), phone()];
    await a.saveGroup(group());
    await a.saveExpense(expense());
    silent = true;
    await a.saveExpense(expense({ title: 'From A', version: 1 }));
    expect(b.getData().expenses[0]!.title).toBe('Lunch');
    expect(await failure(b.saveExpense(expense({ title: 'From B', version: 1 })))).toBe('conflict');
    // Nothing lost, and B already has A's version to show.
    expect(b.getData().expenses[0]).toMatchObject({ title: 'From A', version: 2 });
    silent = false;
    await b.saveExpense(expense({ title: 'From B', version: 2 }));
    expect(a.getData().expenses[0]).toMatchObject({ title: 'From B', version: 3 });
  });

  it('can save at the very same moment', async () => {
    const [a, b] = [phone(), phone()];
    await a.saveGroup(group());
    await a.saveExpense(expense());
    const same = [a, b].map((p) => failure(p.saveExpense(expense({ title: 'Mine', version: 1 }))));
    expect((await Promise.all(same)).sort()).toEqual(['conflict', 'saved']);
    // Different things do not disturb each other.
    const different = [
      failure(a.saveExpense(expense({ id: 'e2' }))),
      failure(b.saveExpense(expense({ id: 'e3' }))),
      failure(b.saveGroup(group({ name: 'New name', version: 1 }))),
    ];
    expect(await Promise.all(different)).toEqual(['saved', 'saved', 'saved']);
    expect(a.getData().expenses).toHaveLength(3);
    expect(a.getData().groups[0]!.name).toBe('New name');
  });

  it('cannot bring back something that was deleted', async () => {
    const [a, b] = [phone(), phone()];
    await a.saveGroup(group());
    await a.saveExpense(expense());
    await b.deleteExpense('e1');
    expect(await failure(a.saveExpense(expense({ version: 1 })))).toBe('gone');
    await b.deleteGroup('trip');
    expect(await failure(a.saveExpense(expense({ id: 'e9' })))).toBe('gone');
    expect(await failure(a.saveGroup(group({ version: 1 })))).toBe('gone');
  });

  it('needs at least two people in a group', async () => {
    const a = phone();
    const first = (count: number) => group().people.slice(0, count);
    expect(await failure(a.saveGroup(group({ people: first(1) })))).toBe('failed');
    expect(await failure(a.saveGroup(group({ people: first(2) })))).toBe('saved');
    expect(await failure(a.saveGroup(group({ version: 1, people: first(1) })))).toBe('failed');
  });

  it('cannot remove a person who was just added to an expense', async () => {
    const [a, b] = [phone(), phone()];
    await a.saveGroup(group());
    const without = (id: string) => group({ version: 1, people: group().people.filter((p) => p.id !== id) });
    silent = true;
    await b.saveExpense(expense());
    expect(await failure(a.saveGroup(without('bo')))).toBe('person_in_use');
    expect(await failure(a.saveGroup(without('cy')))).toBe('saved');
  });
});

describe('logs', () => {
  const texts = (store = phone()) => {
    let found: LogEntry[] | null = [];
    store.watchLogs('trip', (entries) => (found = entries))();
    return found && found.map((entry) => logText(entry, true).replace(/\u00a0/g, ' '));
  };

  it('list what everyone saved, newest first, and go with the group', async () => {
    const [a, b] = [phone(), phone()];
    await a.saveGroup(group());
    await b.saveExpense(expense());
    silent = true;
    await a.saveExpense(expense({ title: 'Brunch', version: 1 }));
    // Refused saves are not listed. Afterwards the text compares with what was really stored.
    expect(await failure(b.saveExpense(expense({ title: 'Dinner', version: 1 })))).toBe('conflict');
    await b.saveExpense(expense({ title: 'Dinner', version: 2 }));
    await b.deleteExpense('e1');
    expect(texts()).toEqual([
      'Expense “Dinner” deleted. ann had paid 10,01 €, split equally between ann and bo.',
      'Expense “Dinner” updated. Name changed from “Brunch” to “Dinner”.',
      'Expense “Brunch” updated. Name changed from “Lunch” to “Brunch”.',
      'Expense “Lunch” created. ann paid 10,01 €, split equally between ann and bo.',
      'Group “Trip” created with ann, bo and cy.',
    ]);
    await a.deleteGroup('trip');
    expect(texts()).toEqual([]);
    online = false;
    expect(texts()).toBeNull();
  });

  it('are sorted by number and leave out wrong entries', () => {
    const text = (name: string) => JSON.stringify({ after: { name, people: group().people } });
    const at = Timestamp.fromMillis(1000);
    const read = logsFromDocument({ entries: { 9: { at, text: text('B') }, 10: { at, text: text('C') }, 2: { at, text: text('A') }, 3: null, 4: { at, text: '{' } } });
    expect(read.map((entry) => [entry.id, entry.after!.name])).toEqual([[10, 'C'], [9, 'B'], [2, 'A']]);
    expect(read[0]!.at).toBe('1970-01-01T00:00:01.000Z');
    expect(logsFromDocument(undefined)).toEqual([]);
  });
});

describe('own changes', () => {
  it('show at once and are not undone by an older answer', async () => {
    const a = phone();
    silent = true;
    await a.saveGroup(group());
    expect(a.getData().groups).toHaveLength(1);
    const real = cloud;
    cloud = new Map();
    phones[0]!.report();
    expect(a.getData().groups).toHaveLength(1);
    cloud = real;
    phones[0]!.report();
    expect(a.getData().groups).toHaveLength(1);
    // Once confirmed, a later deletion by someone else counts.
    cloud = new Map();
    phones[0]!.report();
    expect(a.getData().groups).toHaveLength(0);
  });
});

describe('without a connection', () => {
  it('still shows the last data, refuses changes, and catches up later', async () => {
    const storage = memory();
    await phone(storage).saveGroup(group());

    online = false;
    const reopened = phone(storage);
    expect(reopened.getStatus()).toBe('offline');
    expect(reopened.getData().groups).toHaveLength(1);
    expect(await failure(reopened.saveExpense(expense()))).toBe('offline');
    expect(await failure(reopened.deleteGroup('trip'))).toBe('offline');
    expect(reopened.getData().groups).toHaveLength(1);
    expect(reopened.getData().expenses).toEqual([]);

    online = true;
    report();
    expect(reopened.getStatus()).toBe('ready');
    await reopened.saveExpense(expense());
    expect(reopened.getData().expenses).toHaveLength(1);
  });

  it('does not keep loading forever', () => {
    vi.useFakeTimers();
    try {
      const a = createSharedStore({ ...remote, watch: () => {} }, memory());
      expect(a.getStatus()).toBe('loading');
      vi.advanceTimersByTime(10_000);
      expect(a.getStatus()).toBe('offline');
    } finally {
      vi.useRealTimers();
    }
  });

  it('tells a lost connection from a refused change', () => {
    expect(reasonFor({ code: 'unavailable' })).toBe('offline');
    expect(reasonFor({ code: 'permission-denied' })).toBe('failed');
    expect(reasonFor(new StoreError('conflict'))).toBe('conflict');
    expect(reasonFor(null)).toBe('failed');
  });
});

describe('wrong data', () => {
  const wrong: [string, Partial<Expense>][] = [
    ['shares that do not add up', { shares: { ann: 500, bo: 500 } }],
    ['a negative share', { shares: { ann: 1101, bo: -100 } }],
    ['a share with decimals', { shares: { ann: 500.5, bo: 500.5 } }],
    ['no shares', { shares: {} }],
    ['a payer outside the group', { paidBy: 'zed' }],
    ['a share for someone outside the group', { shares: { ann: 501, zed: 500 } }],
    ['a choice for someone outside the group', { split: equal('ann', 'zed'), shares: { ann: 501, bo: 500 } }],
    ['an unknown way to split', { split: { method: 'magic' as 'equal', values: { ann: 1 } }, shares: { ann: 501, bo: 500 } }],
    ['nothing to pay', { amount: 0, shares: { ann: 0 } }],
    ['no title', { title: '' }],
    ['a wrong date', { date: 'yesterday' }],
    ['an unknown currency', { currency: 'XXX' as 'EUR' }],
  ];

  it.each(wrong)('is not saved: %s', async (_, change) => {
    const a = phone();
    await a.saveGroup(group());
    expect(await failure(a.saveExpense(expense(change)))).toBe('failed');
    expect(a.getData().expenses).toEqual([]);
  });

  it('is left out when loading, without losing the rest', () => {
    const document = {
      name: 'Trip', people: group().people, version: 2, revision: 5,
      createdAt: Timestamp.fromMillis(0), updatedAt: Timestamp.fromMillis(1000),
      expenses: {
        e1: JSON.stringify(expense({ version: 1 })), broken: '{', list: '[]', nothing: null,
        ...Object.fromEntries(wrong.map(([name, change]) => [name, JSON.stringify(expense(change))])),
      },
    };
    const record = fromDocument('trip', document)!;
    expect(record).toMatchObject({ revision: 5, group: { version: 2, updatedAt: '1970-01-01T00:00:01.000Z' } });
    expect(record.expenses).toEqual([expense({ version: 1 })]);
    expect(fromDocument('trip', { ...document, people: 'nobody' })).toBeNull();
    expect(fromDocument('trip', {})).toBeNull();
  });
});

it('keeps payment info beside the people, where older versions leave it alone', () => {
  const people = [{ id: 'ann', name: 'Ann', payment: '0401' }, { id: 'bo', name: 'Bo' }];
  const stored = peopleFields(people);
  expect(stored).toEqual({ people: [{ id: 'ann', name: 'Ann' }, { id: 'bo', name: 'Bo' }], payments: { ann: '0401' } });
  expect(peopleFields(people.slice(1)).payments).toBeNull();
  const document = { name: 'Trip', version: 1, revision: 1, expenses: {}, ...stored };
  expect(fromDocument('trip', document)!.group.people).toEqual(people);
  const wrong = { ann: 5, bo: '', gone: '0402' };
  expect(fromDocument('trip', { ...document, payments: wrong })!.group.people).toEqual(stored.people);
});

it('sends only the expense that changed', () => {
  const empty = putGroup(group())(undefined);
  const one = putExpense(expense())(empty);
  const two = putExpense(expense({ id: 'e2' }))(one);
  expect(Object.keys(changedExpenses(one, two))).toEqual(['e2']);
  expect(changedExpenses(two, one)).toEqual({ e2: null });
  expect(changedExpenses(two, putGroup(group({ name: 'New', version: 1 }))(two))).toEqual({});
});
