'use client';

import { useCallback, useEffect, useRef } from 'react';

/**
 * Registers keyed `setTimeout` callbacks that automatically clear any previous
 * timer for the same key and cancel all pending timers on component unmount.
 */
export function useManagedTimeouts(): (
  key: string,
  fn: () => void,
  ms: number,
) => void {
  const timersRef = useRef<Map<string, ReturnType<typeof setTimeout>>>(
    new Map(),
  );

  useEffect(() => {
    const timers = timersRef.current;
    return () => {
      timers.forEach((id) => clearTimeout(id));
      timers.clear();
    };
  }, []);

  return useCallback((key: string, fn: () => void, ms: number) => {
    const prev = timersRef.current.get(key);
    if (prev !== undefined) {
      clearTimeout(prev);
    }
    const id = setTimeout(() => {
      timersRef.current.delete(key);
      fn();
    }, ms);
    timersRef.current.set(key, id);
  }, []);
}
