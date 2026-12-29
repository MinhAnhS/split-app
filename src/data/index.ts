import { useEffect, useMemo, useState, useSyncExternalStore } from 'react';
import type { LogEntry } from '../lib/logs';
import { FIREBASE } from './config';
import { createLocalStore } from './localStore';
import { createSharedStore, type Remote } from './sharedStore';
import { StoreError, type Store } from './store';

/** Firebase is large, so it loads in the background while the app already shows the last data. */
function firebase(): Remote {
  let loading: Promise<Remote> | undefined;
  const load = () =>
    (loading ??= import('./firebase').then((module) => module.connectFirebase(FIREBASE))).catch((error: unknown) => {
      loading = undefined;
      console.warn('Firebase could not be loaded:', error);
      throw new StoreError('offline');
    });
  return {
    watch(onRecords, onLost) {
      const start = () =>
        load().then(
          (remote) => remote.watch(onRecords, onLost),
          () => {
            onLost();
            setTimeout(start, 10_000);
          },
        );
      void start();
    },
    change: async (groupId, change) => (await load()).change(groupId, change),
    watchLogs(groupId, onLogs) {
      let stop: (() => void) | undefined;
      let stopped = false;
      const start = () =>
        load().then(
          (remote) => {
            if (!stopped) stop = remote.watchLogs(groupId, onLogs);
          },
          () => {
            if (stopped) return;
            onLogs(null);
            setTimeout(start, 10_000);
          },
        );
      void start();
      return () => {
        stopped = true;
        stop?.();
      };
    },
  };
}

/** The one place that decides where data is kept. */
export const store: Store = FIREBASE.apiKey && FIREBASE.projectId ? createSharedStore(firebase()) : createLocalStore();

export function useData() {
  return useSyncExternalStore(store.subscribe, store.getData);
}

export function useStatus() {
  return useSyncExternalStore(store.subscribe, store.getStatus);
}

/** A group with its expenses, newest first. Undefined if the group does not exist. */
export function useGroup(id: string) {
  const { groups, expenses } = useData();
  return useMemo(() => {
    const group = groups.find((g) => g.id === id);
    if (!group) return undefined;
    const own = expenses.filter((e) => e.groupId === id);
    own.sort((a, b) => (a.date === b.date ? (a.updatedAt < b.updatedAt ? 1 : -1) : a.date < b.date ? 1 : -1));
    return { group, expenses: own };
  }, [groups, expenses, id]);
}

/** The logs of a group, newest first. Undefined while loading, null without a connection. */
export function useLogs(groupId: string) {
  const [logs, setLogs] = useState<LogEntry[] | null>();
  // What was loaded once stays on screen when the connection is lost.
  useEffect(() => store.watchLogs(groupId, (next) => setLogs((shown) => next ?? shown ?? null)), [groupId]);
  return logs;
}
