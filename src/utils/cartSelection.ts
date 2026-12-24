type Line = { product: { id: string; storeManagerId?: string } };

/** Ticked lines. One order = one store, so only the first ticked item's store stays selected. */
export function selectedLines<T extends Line>(lines: T[], unticked: string[]): T[] {
  const on = lines.filter((l) => !unticked.includes(l.product.id));
  return on.filter((l) => l.product.storeManagerId === on[0].product.storeManagerId);
}

/** The new unticked list after tapping one item. Ticking another store's item switches stores. */
export function toggleLine(lines: Line[], unticked: string[], id: string): string[] {
  const on = selectedLines(lines, unticked).map((l) => l.product.id);
  const store = lines.find((l) => l.product.id === id)?.product.storeManagerId;
  const next = on.includes(id)
    ? on.filter((x) => x !== id)
    : [...lines.filter((l) => on.includes(l.product.id) && l.product.storeManagerId === store).map((l) => l.product.id), id];
  return lines.map((l) => l.product.id).filter((x) => !next.includes(x));
}
