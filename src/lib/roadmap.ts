import { diffDays } from "./dates";

/** The roadmap is always a fixed 30-day programme from the challenge start, whatever the challenge length. */
export const ROADMAP_DAYS = 30;

/** Roadmap day (1-based) for a date; < 1 before start, > 30 after the roadmap ended. */
export function roadmapDay(startDate: string, today: string) {
  return diffDays(today, startDate) + 1;
}

export type PhaseRange = { id: string; start_day: number; end_day: number };

/** Phase covering a roadmap day, or undefined (before start, after Day 30, or a gap). */
export function phaseForDay<T extends PhaseRange>(phases: T[], day: number): T | undefined {
  if (day < 1 || day > ROADMAP_DAYS) return undefined;
  return [...phases].sort((a, b) => a.start_day - b.start_day).find((p) => day >= p.start_day && day <= p.end_day);
}

/** Describes overlaps, gaps and out-of-range days in the phase day ranges. */
export function rangeIssues(phases: PhaseRange[]): string[] {
  const out: string[] = [];
  const covered = new Map<number, number>();
  for (const p of phases) {
    if (p.start_day > p.end_day) out.push(`A phase ends (Day ${p.end_day}) before it starts (Day ${p.start_day}).`);
    if (p.start_day < 1 || p.end_day > ROADMAP_DAYS) out.push(`Day ranges must stay within Day 1–${ROADMAP_DAYS}.`);
    for (let d = Math.max(1, p.start_day); d <= Math.min(ROADMAP_DAYS, p.end_day); d++) covered.set(d, (covered.get(d) ?? 0) + 1);
  }
  const over = [...covered].filter(([, n]) => n > 1).map(([d]) => d);
  const gaps: number[] = [];
  for (let d = 1; d <= ROADMAP_DAYS; d++) if (!covered.has(d)) gaps.push(d);
  const fmt = (ds: number[]) => (ds.length > 4 ? `${ds.slice(0, 4).join(", ")}…` : ds.join(", "));
  if (over.length) out.push(`Overlapping phases on Day ${fmt(over)} — the earlier-starting phase is shown as current.`);
  if (gaps.length) out.push(`No phase covers Day ${fmt(gaps)}.`);
  return [...new Set(out)];
}
