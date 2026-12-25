import { useCallback, useEffect } from 'react';
import { useBlocker } from 'react-router-dom';

interface UnsavedChangesGuard {
  /** True while an in-app navigation is waiting for the user's decision. */
  isBlocked: boolean;
  /** Leave the page, discarding changes. */
  proceed: () => void;
  /** Stay on the page. */
  cancel: () => void;
}

/**
 * Guards against losing unsaved changes: in-app navigation is blocked until the
 * caller resolves it (render a confirmation with `isBlocked`), and closing or
 * refreshing the tab triggers the browser's own prompt.
 */
export function useUnsavedChangesGuard(isDirty: boolean): UnsavedChangesGuard {
  const blocker = useBlocker(
    ({ currentLocation, nextLocation }) => isDirty && currentLocation.pathname !== nextLocation.pathname,
  );

  useEffect(() => {
    if (!isDirty) return;

    const handler = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener('beforeunload', handler);
    return () => window.removeEventListener('beforeunload', handler);
  }, [isDirty]);

  const proceed = useCallback(() => blocker.state === 'blocked' && blocker.proceed(), [blocker]);
  const cancel = useCallback(() => blocker.state === 'blocked' && blocker.reset(), [blocker]);

  return { isBlocked: blocker.state === 'blocked', proceed, cancel };
}
