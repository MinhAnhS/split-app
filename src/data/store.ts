import type { LogEntry } from '../lib/logs';
import type { Expense, Group } from '../lib/types';

export interface Data {
  groups: Group[];
  expenses: Expense[];
}

/**
 * - loading: nothing to show yet
 * - ready:   showing the latest data
 * - offline: no connection; showing what was loaded last, which may be nothing
 */
export type Status = 'loading' | 'ready' | 'offline';

/**
 * Everything the screens need from storage. The screens only know this interface.
 *
 * Saving sends the `version` the change was based on. If someone else saved in the meantime, the
 * store loads their version and fails with 'conflict', so nothing is overwritten by accident.
 */
export interface Store {
  /** Must return the same object until something changes. */
  getData(): Data;
  getStatus(): Status;
  /** Called when the data or the status changes. */
  subscribe(onChange: () => void): () => void;
  /** Creates (version 0) or replaces. */
  saveGroup(group: Group): Promise<void>;
  /** Also deletes the group's expenses. */
  deleteGroup(id: string): Promise<void>;
  /** Creates (version 0) or replaces, and marks the group as updated. */
  saveExpense(expense: Expense): Promise<void>;
  deleteExpense(id: string): Promise<void>;
  /**
   * Calls `onLogs` with the logs of a group, newest first, now and after each change. With null if
   * they cannot be loaded without a connection; it keeps trying. Returns a function that stops it.
   */
  watchLogs(groupId: string, onLogs: (logs: LogEntry[] | null) => void): () => void;
}

export type FailReason =
  /** Someone else changed it since it was opened. */
  | 'conflict'
  /** Someone else deleted it. */
  | 'gone'
  /** A removed person has expenses. */
  | 'person_in_use'
  /** No connection. */
  | 'offline'
  | 'failed';

/** Every failed save rejects with this. */
export class StoreError extends Error {
  constructor(readonly reason: FailReason) {
    super(reason);
  }
}

export const failReason = (error: unknown): FailReason => (error instanceof StoreError ? error.reason : 'failed');

export const FAIL_TEXT: Record<FailReason, string> = {
  conflict: 'Someone else just changed this. Please try again.',
  gone: 'Someone else deleted this, so it can no longer be saved.',
  person_in_use: 'Someone you removed now has expenses, so they have to stay. Tap Discard to start again.',
  offline: 'There is no connection, so this could not be saved. Please try again later.',
  failed: 'This could not be saved. Please try again.',
};
