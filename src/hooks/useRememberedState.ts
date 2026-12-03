import { Dispatch, SetStateAction, useEffect, useState } from 'react';

// useState that is remembered for the whole app session, even if the screen is unmounted and
// opened again (e.g. Store -> Resell -> Store, or after a navigation reset). Filters / search typed
// on Store and Resell use it so they only clear when the user clears them.
//
//   const [sort, setSort] = useRememberedState('resell:sort', 'Recommended');
//
// Pass `enabled = false` to behave like a plain useState (e.g. for a one-off offer view).
const memory = new Map<string, unknown>();

export function useRememberedState<T>(key: string, initial: T, enabled = true): [T, Dispatch<SetStateAction<T>>] {
  const [value, setValue] = useState<T>(() => (enabled && memory.has(key) ? (memory.get(key) as T) : initial));
  useEffect(() => {
    if (enabled) memory.set(key, value);
  }, [key, value, enabled]);
  return [value, setValue];
}

/** Forget everything remembered under `prefix` (no prefix = everything, e.g. on sign out). */
export function forgetRemembered(prefix = ''): void {
  for (const k of Array.from(memory.keys())) if (k.startsWith(prefix)) memory.delete(k);
}
