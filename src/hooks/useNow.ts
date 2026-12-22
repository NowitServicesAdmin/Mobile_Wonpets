import { useEffect, useState } from 'react';

/** Re-renders every `ms` so time-based buttons (Start / Join / lock) appear without a manual refresh. */
export function useNow(ms = 15000): number {
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), ms);
    return () => clearInterval(t);
  }, [ms]);
  return now;
}
