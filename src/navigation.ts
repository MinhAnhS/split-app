import { useEffect, useRef, useSyncExternalStore } from 'react';

/**
 * Small router. The current screen is kept after the # in the address, which works on
 * GitHub Pages without any server setup.
 */
const listeners = new Set<() => void>();
const currentPath = () => window.location.hash.slice(1) || '/';
const depth = () => (window.history.state?.depth as number | undefined) ?? 0;

let path = currentPath();
/** Whatever is open and wants to handle the back button. The last one added goes first. */
let guards: (() => void)[] = [];

function show(next: string) {
  path = next;
  window.scrollTo(0, 0);
  listeners.forEach((listener) => listener());
}

window.addEventListener('popstate', () => {
  const guard = guards.at(-1);
  if (guard && currentPath() !== path) {
    // There are unsaved changes or an open window: stay here and let that decide what to do.
    window.history.pushState({ depth: depth() + 1 }, '', `#${path}`);
    guard();
    return;
  }
  show(currentPath());
});

export function navigate(to: string, options: { replace?: boolean } = {}) {
  if (options.replace) window.history.replaceState({ depth: depth() }, '', `#${to}`);
  else window.history.pushState({ depth: depth() + 1 }, '', `#${to}`);
  show(to);
}

/** Goes to the previous screen, or to `parent` if the app was opened on this one. */
export function goBack(parent: string) {
  guards = [];
  if (depth() > 0) window.history.back();
  else navigate(parent, { replace: true });
}

export function usePath() {
  return useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    () => path,
  );
}

/**
 * While `active`, the phone's back button calls `onLeave` instead of leaving the screen.
 * With `warn`, the browser also asks before the whole page is closed.
 */
export function useLeaveGuard(active: boolean, onLeave: () => void, warn = true) {
  const latest = useRef(onLeave);
  useEffect(() => {
    latest.current = onLeave;
  });
  useEffect(() => {
    if (!active) return;
    const own = () => latest.current();
    const ask = (event: BeforeUnloadEvent) => event.preventDefault();
    guards.push(own);
    if (warn) window.addEventListener('beforeunload', ask);
    return () => {
      guards = guards.filter((guard) => guard !== own);
      window.removeEventListener('beforeunload', ask);
    };
  }, [active, warn]);
}
