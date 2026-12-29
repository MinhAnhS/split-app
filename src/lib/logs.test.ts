import { describe, expect, it } from 'vitest';
import { findChange, logText, readEntry } from './logs';
import type { Expense, Group, Split } from './types';

const people = ['Ann', 'Bo', 'Cy', 'Di'].map((name) => ({ id: name.toLowerCase(), name }));
const group: Group = { id: 'trip', name: 'Trip', people, createdAt: '', updatedAt: '', version: 1 };
const equal = (...ids: string[]): Split => ({ method: 'equal', values: Object.fromEntries(ids.map((id) => [id, 1])) });
const lunch: Expense = {
  id: 'e1', groupId: 'trip', title: 'Lunch', currency: 'EUR', amount: 3990, date: '2026-03-15T15:31', paidBy: 'ann',
  split: equal('ann', 'bo'), shares: {}, updatedAt: '', version: 1,
};
const plain = (text: string) => text.replace(/\u00a0/g, ' ');

/** What the logs say when the expense goes from one version to another. */
function expenseText(was: Expense | null, now: Expense | null, inGroup = false) {
  const state = (expense: Expense | null) => ({ group, expenses: expense ? [expense] : [] });
  const change = findChange(state(was), state(now));
  return change && plain(logText(change, inGroup));
}
const lunchWith = (change: Partial<Expense>) => expenseText(lunch, { ...lunch, ...change });
const groupText = (change: Partial<Group>) => {
  const found = findChange({ group, expenses: [lunch] }, { group: { ...group, ...change }, expenses: [lunch] });
  return found && logText(found, true);
};

describe('an expense', () => {
  it('created and deleted', () => {
    expect(expenseText(null, lunch)).toBe('Expense “Lunch” created. Ann paid 39,90 €, split equally between Ann and Bo.');
    expect(expenseText(null, { ...lunch, split: equal('ann', 'bo', 'cy', 'di') })).toBe(
      'Expense “Lunch” created. Ann paid 39,90 €, split equally between everyone (4 people).',
    );
    expect(expenseText(null, { ...lunch, split: equal('bo') })).toBe('Expense “Lunch” created. Ann paid 39,90 €, only for Bo.');
    expect(expenseText(null, { ...lunch, split: { method: 'percent', values: { bo: 2550, cy: 7450 } } })).toBe(
      'Expense “Lunch” created. Ann paid 39,90 €, split by percentage: Bo 25,5%, Cy 74,5%.',
    );
    expect(expenseText(lunch, null, true)).toBe('Expense “Lunch” deleted. Ann had paid 39,90 €, split equally between Ann and Bo.');
  });

  it('changed, one thing at a time', () => {
    expect(lunchWith({ title: 'Dinner' })).toBe('Name changed from “Lunch” to “Dinner”.');
    expect(lunchWith({ amount: 5432 })).toBe('Amount changed from 39,90 € to 54,32 €.');
    expect(lunchWith({ currency: 'USD' })).toBe('Amount changed from 39,90 € to 39,90 $.');
    expect(lunchWith({ paidBy: 'cy' })).toBe('Paid by Cy instead of Ann.');
    expect(lunchWith({ date: '2026-03-16T09:05' })).toBe('Time changed from 15 Mar 2026, 15:31 to 16 Mar 2026, 09:05.');
    expect(lunchWith({ split: equal('bo', 'cy', 'di') })).toBe('Added Cy and Di to the split. Removed Ann from the split.');
    expect(lunchWith({ split: { method: 'exact', values: { ann: 1000, bo: 2990 } } })).toBe(
      'Now split by exact amounts: Ann 10,00 €, Bo 29,90 €.',
    );
  });

  it('changed in several ways, in a group with others', () => {
    expect(expenseText(lunch, { ...lunch, title: 'Dinner', amount: 5432, split: equal('ann', 'bo', 'cy') }, true)).toBe(
      'Expense “Dinner” updated. Name changed from “Lunch” to “Dinner”. Amount changed from 39,90 € to 54,32 €. Added Cy to the split.',
    );
  });

  it('back to an equal split, or other shares', () => {
    const exact = { ...lunch, split: { method: 'exact', values: { ann: 1000, bo: 2990 } } as Split };
    expect(expenseText(exact, lunch)).toBe('Now split equally between Ann and Bo.');
    expect(expenseText(exact, { ...exact, split: { method: 'exact', values: { ann: 2000, bo: 1990 } } })).toBe(
      'Now split by exact amounts: Ann 20,00 €, Bo 19,90 €.',
    );
  });

  it('saved without a change is not listed', () => {
    expect(lunchWith({ version: 2, updatedAt: 'later' })).toBeNull();
  });
});

describe('a group', () => {
  it('created and changed', () => {
    expect(logText(findChange(undefined, { group, expenses: [] })!, true)).toBe('Group “Trip” created with Ann, Bo, Cy and Di.');
    expect(groupText({ name: 'Holiday' })).toBe('Group name changed from “Trip” to “Holiday”.');
    expect(groupText({ people: [...people, { id: 'x', name: 'Eve' }, { id: 'y', name: 'Flo' }] })).toBe('Added Eve and Flo.');
    expect(groupText({ people: people.slice(0, 3) })).toBe('Removed Di.');
    expect(groupText({ people: people.map((p) => (p.id === 'bo' ? { ...p, name: 'Bob' } : p)) })).toBe('Renamed Bo to Bob.');
    expect(groupText({})).toBeNull();
  });

  it('payment info is mentioned, but never shown', () => {
    const paying = (id: string, payment?: string) => people.map((p) => (p.id === id ? { ...p, payment } : p));
    const found = (was: Group['people'], now: Group['people']) => {
      const state = (list: Group['people']) => ({ group: { ...group, people: list }, expenses: [lunch] });
      const change = findChange(state(was), state(now))!;
      expect(JSON.stringify(change)).not.toMatch(/0401|0402/);
      expect(readEntry(1, '', JSON.stringify(change))).not.toBeNull();
      return logText(change, true);
    };
    expect(found(people, paying('bo', '0401'))).toBe('Payment info added for Bo.');
    expect(found(paying('bo', '0401'), paying('bo', '0402'))).toBe('Payment info changed for Bo.');
    expect(found(paying('bo', '0401'), people)).toBe('Payment info removed for Bo.');
    expect(found(people, [...people, { id: 'x', name: 'Eve C.', payment: '0401' }])).toBe('Added Eve C. Payment info added for Eve C.'.replaceAll('Eve C', 'Eve\u00a0C'));
    expect(found(paying('bo', '0401'), paying('bo', '0401').map((p) => (p.id === 'bo' ? { ...p, name: 'Bob' } : p)))).toBe('Renamed Bo to Bob.');
    expect(found(paying('di', '0401'), people.slice(0, 3))).toBe('Removed Di.');
    const created = findChange(undefined, { group: { ...group, people: paying('bo', '0401') }, expenses: [] })!;
    expect(JSON.stringify(created)).not.toContain('0401');
    expect(logText(created, true)).toBe('Group “Trip” created with Ann, Bo, Cy and Di. Payment info added for Bo.');
  });
});

it('survives being stored, and skips what cannot be read', () => {
  const change = findChange({ group, expenses: [] }, { group, expenses: [lunch] })!;
  expect(readEntry(3, 'now', JSON.stringify(change))).toEqual({ id: 3, at: 'now', ...change });
  for (const wrong of [undefined, '', '{', '{}', 'null', '[]', '{"after":{}}', '{"expense":{"title":"X"},"after":{}}']) {
    expect(readEntry(1, '', wrong)).toBeNull();
  }
});
