import { describe, expect, it } from "vitest";
import { phaseForDay, rangeIssues, roadmapDay } from "./roadmap";
const P = [{ id: "1", start_day: 1, end_day: 7 }, { id: "2", start_day: 8, end_day: 14 }, { id: "3", start_day: 15, end_day: 21 }, { id: "4", start_day: 22, end_day: 28 }, { id: "5", start_day: 29, end_day: 30 }];
describe("roadmap day", () => {
  it("start date is Day 1", () => expect(roadmapDay("2026-12-01", "2026-12-01")).toBe(1));
  it("day 30 is 29 days after start even on a 75-day challenge", () => expect(roadmapDay("2026-12-01", "2026-12-30")).toBe(30));
});
describe("current phase", () => {
  it("day 8 is phase 2", () => expect(phaseForDay(P, 8)?.id).toBe("2"));
  it("day 30 is phase 5", () => expect(phaseForDay(P, 30)?.id).toBe("5"));
  it("after day 30 there is no current phase (no loop)", () => expect(phaseForDay(P, 31)).toBeUndefined());
  it("before start there is none", () => expect(phaseForDay(P, 0)).toBeUndefined());
});
describe("range issues", () => {
  it("defaults are clean", () => expect(rangeIssues(P)).toEqual([]));
  it("flags overlaps and gaps", () => {
    const r = rangeIssues([{ id: "a", start_day: 1, end_day: 10 }, { id: "b", start_day: 8, end_day: 20 }]);
    expect(r.some((x) => x.startsWith("Overlapping"))).toBe(true);
    expect(r.some((x) => x.startsWith("No phase covers Day 21"))).toBe(true);
  });
});
