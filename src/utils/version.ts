/** Compares dotted versions: negative if a < b, 0 if equal, positive if a > b. Missing parts count as 0. */
export function compareVersions(a: string, b: string): number {
  const x = a.split('.');
  const y = b.split('.');
  for (let i = 0; i < Math.max(x.length, y.length); i++) {
    const diff = (parseInt(x[i], 10) || 0) - (parseInt(y[i], 10) || 0);
    if (diff) return diff;
  }
  return 0;
}

/** Below min: must update. Below max (the latest release): may update. Otherwise nothing. */
export function updateKind(current: string, min: string, max: string): 'force' | 'optional' | null {
  if (compareVersions(current, min) < 0) return 'force';
  if (compareVersions(current, max) < 0) return 'optional';
  return null;
}