import { useEffect, useState } from 'react';
import { appointmentsService } from '../services/appointments.service';

/** Used until the list loads, or when it can't be loaded. */
export const DEFAULT_VISIT_TYPES = ['General', 'Vaccination', 'Surgery', 'Emergency', 'Follow Up'];

let cache: string[] | null = null;

/** Visit types from GET /visit-types (the web useVisitTypes hook); `current` is kept in the list so an older value still shows. */
export function useVisitTypes(current?: string) {
  const [types, setTypes] = useState<string[]>(cache ?? DEFAULT_VISIT_TYPES);
  useEffect(() => {
    if (cache) return;
    let off = false;
    appointmentsService.visitTypes()
      .then((l) => { if (l.length) { cache = l; if (!off) setTypes(l); } })
      .catch(() => { /* keep the defaults */ });
    return () => { off = true; };
  }, []);
  return current && !types.includes(current) ? [...types, current] : types;
}
