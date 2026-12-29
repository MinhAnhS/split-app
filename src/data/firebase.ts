import { initializeApp } from 'firebase/app';
import {
  collection,
  deleteField,
  doc,
  getFirestore,
  onSnapshot,
  runTransaction,
  serverTimestamp,
  Timestamp,
  type DocumentData,
} from 'firebase/firestore';
import { findChange, readEntry, type LogEntry } from '../lib/logs';
import { isExpenseOf, isPeople, type GroupRecord } from './records';
import type { Person } from '../lib/types';
import type { Remote } from './sharedStore';
import { StoreError, type FailReason } from './store';

/**
 * How a group is stored: one document per group in the collection "groups", with its expenses
 * inside. Opening the app then costs one read per group, however many expenses there are.
 * Each expense is stored as text (JSON), because Firestore would otherwise index every number in it.
 *
 * Payment info is stored beside the people, not in them: versions before v1.4 write the whole list
 * of people with every save, and would erase it.
 *
 * The logs of a group are a second document with the same id, in the collection "logs". It is only
 * read when someone opens them. Each entry has the group's `revision` as its key.
 */
const TIMEOUT = 15_000;
const TRY_AGAIN = 10_000;

const time = (value: unknown) => (value instanceof Timestamp ? value.toDate() : new Date(0)).toISOString();

/** Reads a document. Leaves out anything that is not correct, so one bad entry cannot break the app. */
export function fromDocument(id: string, data: DocumentData): GroupRecord | null {
  if (typeof data.name !== 'string' || !isPeople(data.people)) return null;
  const payments = (data.payments ?? {}) as Record<string, unknown>;
  const group = {
    id,
    name: data.name,
    people: data.people.map(({ id, name }): Person => {
      const payment = payments[id];
      return { id, name, ...(typeof payment === 'string' && payment && { payment }) };
    }),
    createdAt: time(data.createdAt),
    updatedAt: time(data.updatedAt),
    version: Number(data.version) || 1,
  };
  const expenses = Object.values((data.expenses ?? {}) as Record<string, unknown>).flatMap((text) => {
    try {
      const expense: unknown = JSON.parse(String(text));
      return isExpenseOf(group, expense) ? [expense] : [];
    } catch {
      return [];
    }
  });
  expenses.sort((a, b) => (a.id < b.id ? -1 : 1));
  return { group, expenses, revision: Number(data.revision) || 1 };
}

/** The people of a group, as stored. `payments` maps the id of a person to their payment info. */
export function peopleFields(people: Person[]) {
  const payments = people.flatMap((p) => (p.payment ? [[p.id, p.payment] as const] : []));
  return {
    people: people.map(({ id, name }) => ({ id, name })),
    payments: payments.length ? Object.fromEntries(payments) : null,
  };
}

/** The entries of a logs document, newest first. */
export function logsFromDocument(data: DocumentData | undefined): LogEntry[] {
  const entries = Object.entries((data?.entries ?? {}) as Record<string, { at?: unknown; text?: unknown } | null>);
  return entries
    .flatMap(([key, entry]) => readEntry(Number(key), time(entry?.at), entry?.text) ?? [])
    .sort((a, b) => b.id - a.id);
}

/** The expenses that differ between two versions: id to new text, or null if deleted. */
export function changedExpenses(before: GroupRecord, after: GroupRecord): Record<string, string | null> {
  const old = new Map(before.expenses.map((e) => [e.id, e]));
  const changed: Record<string, string | null> = {};
  for (const expense of after.expenses) {
    if (old.get(expense.id) !== expense) changed[expense.id] = JSON.stringify(expense);
    old.delete(expense.id);
  }
  for (const id of old.keys()) changed[id] = null;
  return changed;
}

export function reasonFor(error: unknown): FailReason {
  if (error instanceof StoreError) return error.reason;
  const code = (error as { code?: string } | null)?.code;
  return code === 'unavailable' || code === 'deadline-exceeded' ? 'offline' : 'failed';
}

export function connectFirebase(config: { apiKey: string; projectId: string }): Remote {
  const db = getFirestore(initializeApp(config));
  const groups = collection(db, 'groups');
  const logs = collection(db, 'logs');

  return {
    watch(onRecords, onLost) {
      const listen = () =>
        onSnapshot(
          groups,
          { includeMetadataChanges: true },
          (snapshot) => {
            // "From cache" means there is no connection: this may be incomplete.
            if (snapshot.metadata.fromCache) onLost();
            else onRecords(snapshot.docs.flatMap((d) => fromDocument(d.id, d.data()) ?? []));
          },
          (error) => {
            // Firebase stops after an error, for example when the rules are not published yet.
            console.warn(`Database: ${error.code}: ${error.message}`);
            onLost();
            setTimeout(listen, TRY_AGAIN);
          },
        );
      listen();
    },

    async change(groupId, change) {
      if (!navigator.onLine) throw new StoreError('offline');
      const ref = doc(groups, groupId);
      const logsRef = doc(logs, groupId);

      const work = runTransaction(db, async (transaction) => {
        if (!change) {
          transaction.delete(ref);
          transaction.delete(logsRef);
          return null;
        }
        const stored = await transaction.get(ref);
        const before = stored.exists() ? (fromDocument(groupId, stored.data()) ?? undefined) : undefined;
        const after = change(before);
        const { name, version } = after.group;
        const { people, payments } = peopleFields(after.group.people);
        const fields = { name, people, version, revision: after.revision, updatedAt: serverTimestamp() };
        if (!before) {
          transaction.set(ref, { ...fields, createdAt: serverTimestamp(), expenses: {}, ...(payments && { payments }) });
        } else {
          const expenses = Object.entries(changedExpenses(before, after)).map(
            ([id, text]) => [`expenses.${id}`, text ?? deleteField()] as const,
          );
          transaction.update(ref, { ...fields, payments: payments ?? deleteField(), ...Object.fromEntries(expenses) });
        }
        const changed = findChange(before, after);
        if (changed) {
          const entry = { at: serverTimestamp(), text: JSON.stringify(changed) };
          transaction.set(logsRef, { entries: { [after.revision]: entry } }, { merge: true });
        }
        return after;
      });

      let timer: ReturnType<typeof setTimeout> | undefined;
      const tooLate = new Promise<never>((_, reject) => {
        timer = setTimeout(() => reject(new StoreError('offline')), TIMEOUT);
      });
      try {
        return await Promise.race([work, tooLate]);
      } catch (error) {
        if (!(error instanceof StoreError)) console.warn('Database:', error);
        throw new StoreError(reasonFor(error));
      } finally {
        clearTimeout(timer);
      }
    },

    watchLogs(groupId, onLogs) {
      let stop = () => {};
      let timer: ReturnType<typeof setTimeout> | undefined;
      const listen = () => {
        stop = onSnapshot(
          doc(logs, groupId),
          { includeMetadataChanges: true },
          (snapshot) => onLogs(snapshot.metadata.fromCache ? null : logsFromDocument(snapshot.data())),
          (error) => {
            console.warn(`Database: ${error.code}: ${error.message}`);
            onLogs(null);
            timer = setTimeout(listen, TRY_AGAIN);
          },
        );
      };
      listen();
      return () => {
        stop();
        clearTimeout(timer);
      };
    },
  };
}
