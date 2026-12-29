import type { LogEntry } from '../lib/logs';
import type { Expense, Group } from '../lib/types';
import { dropExpense, putExpense, putGroup, type Change, type GroupRecord } from './records';
import { StoreError, type Data, type Status, type Store } from './store';

/** The connection to the database. firebase.ts is the real one; the tests use their own. */
export interface Remote {
  /**
   * Calls `onRecords` with every group now and after each change, and `onLost` when the
   * connection is gone. Keeps trying by itself.
   */
  watch(onRecords: (records: GroupRecord[]) => void, onLost: () => void): void;
  /**
   * Changes one group, or deletes it if `change` is null. Nobody else's save can come in between.
   * Resolves with what was stored. Rejects with a StoreError, also when there is no connection.
   * What changed (`findChange`) is added to the group's logs in the same step, so neither can be
   * saved without the other. Deleting a group deletes its logs.
   */
  change(groupId: string, change: Change | null): Promise<GroupRecord | null>;
  /** See `Store`. */
  watchLogs(groupId: string, onLogs: (logs: LogEntry[] | null) => void): () => void;
}

const KEY = 'split-app/shared/v2';
/** How long our own save may take to come back through `watch`. */
const CONFIRM_WITHIN = 10_000;
/** After this long without a first answer, say that there is no connection. It keeps trying. */
const ANSWER_WITHIN = 10_000;

/**
 * Keeps the groups in the shared database. A copy of the last data is kept on the device, so the
 * app opens at once and can be read without a connection.
 */
export function createSharedStore(remote: Remote, storage: Storage = window.localStorage): Store {
  let saved = '';
  let records: GroupRecord[] = [];
  let data: Data = { groups: [], expenses: [] };
  let status: Status = 'loading';
  const listeners = new Set<() => void>();
  /** Our own saves that `watch` has not reported yet. Null means deleted. */
  const own = new Map<string, { record: GroupRecord | null; at: number }>();

  try {
    const copy = JSON.parse(storage.getItem(KEY) ?? '[]') as GroupRecord[];
    if (Array.isArray(copy)) use(copy);
  } catch {
    // Unreadable copy: start empty and wait for the database.
  }

  function use(next: GroupRecord[]): boolean {
    const text = JSON.stringify(next);
    if (text === saved) return false;
    saved = text;
    records = next;
    data = { groups: next.map((r) => r.group), expenses: next.flatMap((r) => r.expenses) };
    return true;
  }

  function show(next: GroupRecord[], nextStatus: Status) {
    const changed = use(next);
    if (!changed && status === nextStatus) return;
    status = nextStatus;
    if (changed) {
      try {
        storage.setItem(KEY, saved);
      } catch {
        // The device is full. The app still works, only without a copy to read offline.
      }
    }
    listeners.forEach((listener) => listener());
  }

  const replace = (list: GroupRecord[], id: string, record: GroupRecord | null) => [
    ...list.filter((r) => r.group.id !== id),
    ...(record ? [record] : []),
  ];

  remote.watch(
    (latest) => {
      // An answer can be older than what we just saved. Then keep ours until the database catches up.
      let next = latest;
      for (const [id, { record, at }] of own) {
        const reported = latest.find((r) => r.group.id === id);
        const seen = record ? reported && reported.revision >= record.revision : !reported;
        if (seen || Date.now() - at > CONFIRM_WITHIN) own.delete(id);
        else next = replace(next, id, record);
      }
      show(next, 'ready');
    },
    () => show(records, 'offline'),
  );
  setTimeout(() => status === 'loading' && show(records, 'offline'), ANSWER_WITHIN);

  async function change(groupId: string, work: Change | null) {
    let newest: GroupRecord | undefined;
    try {
      const record = await remote.change(groupId, work && ((current) => work((newest = current))));
      own.set(groupId, { record, at: Date.now() });
      show(replace(records, groupId, record), status);
    } catch (error) {
      // Show what the other person did before the screen asks what to do.
      if (error instanceof StoreError && error.reason === 'conflict' && newest) {
        show(replace(records, groupId, newest), status);
      }
      throw error;
    }
  }

  return {
    getData: () => data,
    getStatus: () => status,
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    saveGroup: (group: Group) => change(group.id, putGroup(group)),
    deleteGroup: (id) => change(id, null),
    saveExpense: (expense: Expense) => change(expense.groupId, putExpense(expense)),
    async deleteExpense(id) {
      const expense = data.expenses.find((e) => e.id === id);
      if (expense) await change(expense.groupId, dropExpense(id));
    },
    watchLogs: (groupId, onLogs) => remote.watchLogs(groupId, onLogs),
  };
}
