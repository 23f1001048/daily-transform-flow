/** Reading pages: whole number, at least 1. Returns the number or null if invalid. */
export function parsePages(v: string): number | null {
  if (v.trim() === "") return null;
  const n = Number(v);
  return Number.isInteger(n) && n >= 1 && n <= 5000 ? n : null;
}
/** Workout set value (reps/seconds/kg/distance): finite, not negative. "" = skip set. */
export function parseSetValue(v: string): number | null {
  if (v.trim() === "") return null;
  const n = Number(v);
  return Number.isFinite(n) && n >= 0 && n <= 100000 ? n : null;
}
export const isDate = (v: string) => /^\d{4}-\d{2}-\d{2}$/.test(v) && !Number.isNaN(Date.parse(v));
