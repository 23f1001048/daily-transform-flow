import { describe, expect, it } from "vitest";
import { consistencyPeriod, habitConsistencyLabel, inConsistencyPeriod } from "./consistency";
import { weekdayOf } from "./dates";

describe("challenge consistency", () => {
  it.each([
    ["2026-12-15", "2027-01-04", 21],
    ["2026-02-01", "2026-03-02", 30],
    ["2026-11-18", "2027-01-31", 75],
  ])("uses every inclusive challenge date for %s–%s", (start, end, length) => {
    const p = consistencyPeriod(start, end, "2026-12-20");
    expect(p.days).toHaveLength(length);
    expect(p.days[0]).toBe(start);
    expect(p.days.at(-1)).toBe(end);
    expect(habitConsistencyLabel(p.days, [start], () => true, null, start)).toBe(`${Math.round(100 / length)}% of due days (${length}d)`);
  });

  it("counts only due-day completions and excludes logs outside the 21-day window", () => {
    const p = consistencyPeriod("2026-12-15", "2027-01-04", "2026-12-20");
    expect(habitConsistencyLabel(p.days, ["2026-12-14", "2026-12-15", "2026-12-16", "2027-01-05"], (d) => weekdayOf(d) === 2, null, "2026-12-20")).toBe("33% of due days (21d)");
    expect(inConsistencyPeriod([{ log_date: "2026-12-14" }, { log_date: p.start }, { log_date: p.end }, { log_date: "2027-01-05" }], p.start, p.end)).toEqual([{ log_date: p.start }, { log_date: p.end }]);
  });

  it("keeps weekly targets separate from the challenge total and ignores future weekly logs", () => {
    const p = consistencyPeriod("2026-12-15", "2027-01-04", "2026-12-20");
    expect(habitConsistencyLabel(p.days, ["2026-12-14", "2026-12-18", "2026-12-21"], () => true, 2, "2026-12-20")).toBe("2/2 this week · 2 in 21d");
  });

  it("updates denominators and labels when the same challenge end date changes", () => {
    const completed = ["2026-12-15", "2026-12-16", "2026-12-17"];
    const label = (end: string) => habitConsistencyLabel(consistencyPeriod("2026-12-15", end, "2026-12-20").days, completed, () => true, null, "2026-12-20");
    expect(label("2027-01-04")).toBe("14% of due days (21d)");
    expect(label("2027-01-13")).toBe("10% of due days (30d)");
    expect(label("2027-02-27")).toBe("4% of due days (75d)");
  });
});