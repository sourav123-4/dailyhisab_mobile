import { useRef, useState } from 'react';

type Fns = Record<string, (...args: any[]) => any>;

/**
 * Returns an object with the same keys whose functions never change identity but always call the
 * latest version passed in. Lets a provider put actions in a memoized context value without
 * wrapping each one in useCallback, so consumers don't re-render just because a parent rendered.
 */
export function useStableCallbacks<T extends Fns>(fns: T): T {
  const latest = useRef(fns);
  latest.current = fns;
  const [stable] = useState(() => {
    const out = {} as Record<string, unknown>;
    for (const key of Object.keys(fns)) {
      out[key] = (...args: unknown[]) => latest.current[key](...args);
    }
    return out as T;
  });
  return stable;
}
