/** A min typed above the max is read the other way round. */
export const orderedRange = (min: number, max: number) => (max > 0 && min > max ? { min: max, max: min } : { min, max });
