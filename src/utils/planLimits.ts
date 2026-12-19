import type { PlanLimits } from '../data/settings';

/** Same rules as the web usePlanLimits hook (and the backend): a missing key is allowed, a null count is unlimited. */
export type PlanLock = { locked: boolean; message: string; code: '' | 'PLAN_FEATURE_LOCKED' | 'PLAN_LIMIT_REACHED' };

export const isFeatureAllowed = (limits: PlanLimits['limits'] | undefined, key: string) => limits?.[key] !== false;

export const countLimitOf = (limits: PlanLimits['limits'] | undefined, key: string): number | null => {
  const v = limits?.[key];
  if (v === null || v === undefined || v === '') return null;
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
};

/** { locked, message, code } for one limit key. While limits are still loading nothing is locked (the server still enforces them). */
export function lockFor(data: PlanLimits | null | undefined, key: string, current?: number): PlanLock {
  if (!data) return { locked: false, message: '', code: '' };
  const limits = data.limits || {};
  const def = (data.defs || []).find((d) => d.key === key);
  if (def?.type === 'toggle' || typeof limits[key] === 'boolean') {
    const locked = !isFeatureAllowed(limits, key);
    return { locked, code: 'PLAN_FEATURE_LOCKED', message: locked ? `${def?.label || 'This feature'} isn't included in your current plan. Upgrade your plan to use it.` : '' };
  }
  const cap = countLimitOf(limits, key);
  const used = current !== undefined ? current : data.usage?.[key];
  const locked = cap !== null && Number(used || 0) >= cap;
  return { locked, code: 'PLAN_LIMIT_REACHED', message: locked ? `Your plan allows ${cap} ${def?.noun || 'items'}. Upgrade your plan to add more.` : '' };
}

/** Store manager "Add" on Products: locked only when both the product and the pet listing caps are full. */
export function storeAddLock(data: PlanLimits | null | undefined) {
  const product = lockFor(data, 'maxProducts');
  const pet = lockFor(data, 'maxPetListings');
  const add: PlanLock = product.locked && pet.locked
    ? { ...product, message: "Your plan's product and pet listing limits are both reached. Upgrade your plan to add more." }
    : { locked: false, message: '', code: '' };
  return { product, pet, add };
}


/** Store reports: the web ReportsPage "custom" period check (dates are YYYY-MM-DD). */
export function reportRangeError(startDate: string, endDate: string, today: string): string | null {
  if (!startDate || !endDate) return 'Choose both dates';
  if (startDate > endDate) return 'Start date must be before the end date';
  if (endDate > today) return "End date can't be in the future";
  return null;
}

/** Growth chip for a server % change (null = nothing to compare). */
export const growthChipOf = (v: number | null | undefined) =>
  v === null || v === undefined ? undefined : { label: `${v >= 0 ? '+' : ''}${v}%`, up: v >= 0 };
