import { dropExpense, putExpense, putGroup, type Change, type GroupRecord } from './records';
import type { Data, Store } from './store';

const KEY = 'split-app/v1';

/** Keeps everything in this browser only. Used while no shared database is set in config.ts. */
export function createLocalStore(storage: Storage = window.localStorage): Store {
  let data = read();
  const listeners = new Set<() => void>();

  function read(): Data {
    try {
      const saved = JSON.parse(storage.getItem(KEY) ?? 'null') as Data | null;
      const versioned = <T extends { version: number }>(list: T[] = []) => list.map((x) => ({ ...x, version: x.version ?? 1 }));
      return { groups: versioned(saved?.groups), expenses: versioned(saved?.expenses) };
    } catch {
      return { groups: [], expenses: [] };
    }
  }

  function notify() {
    listeners.forEach((listener) => listener());
  }

  async function write(groupId: string | undefined, change: Change | null) {
    // Start from what is stored, in case another tab changed something.
    const { groups, expenses } = read();
    const group = groups.find((g) => g.id === groupId);
    const current: GroupRecord | undefined = group && {
      group,
      expenses: expenses.filter((e) => e.groupId === groupId),
      revision: 0,
    };
    const next = change?.(current);
    data = {
      groups: [...groups.filter((g) => g.id !== groupId), ...(next ? [next.group] : [])],
      expenses: [...expenses.filter((e) => e.groupId !== groupId), ...(next?.expenses ?? [])],
    };
    storage.setItem(KEY, JSON.stringify(data));
    notify();
  }

  window.addEventListener('storage', (event) => {
    if (event.key !== KEY && event.key !== null) return;
    data = read();
    notify();
  });

  return {
    getData: () => data,
    getStatus: () => 'ready',
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    saveGroup: (group) => write(group.id, putGroup(group)),
    deleteGroup: (id) => write(id, null),
    saveExpense: (expense) => write(expense.groupId, putExpense(expense)),
    async deleteExpense(id) {
      const expense = data.expenses.find((e) => e.id === id);
      if (expense) await write(expense.groupId, dropExpense(id));
    },
  };
}
