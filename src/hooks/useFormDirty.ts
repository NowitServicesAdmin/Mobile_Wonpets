import { useEffect, useRef, useState } from 'react';

const serialize = (v: unknown) =>
  JSON.stringify(v, (_k, x) => (x === undefined ? null : x));

/**
 * True when `values` differ from the snapshot taken when `resetKey` last changed.
 * Pass a resetKey that changes when an edit form loads (e.g. the record id), so the baseline
 * is the freshly loaded data. Reverting a change makes it false again.
 */
export default function useFormDirty(values: unknown, resetKey: unknown): boolean {
  const base = useRef<string | null>(null);
  const latest = useRef(values);
  const [, bump] = useState(0);
  latest.current = values;

  useEffect(() => {
    // Forget the old baseline, then snapshot once any populate-on-open effects have settled.
    base.current = null;
    const id = setTimeout(() => {
      base.current = serialize(latest.current);
      bump((n) => n + 1);
    }, 0);
    return () => clearTimeout(id);
  }, [resetKey]);

  return base.current !== null && serialize(values) !== base.current;
}

/** True when every value is non-empty (strings are trimmed). */
export const allFilled = (...vals: unknown[]): boolean =>
  vals.every((v) => (typeof v === 'string' ? v.trim() !== '' : v !== null && v !== undefined && v !== false));
