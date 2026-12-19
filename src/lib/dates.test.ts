import { describe, expect, it } from "vitest";
import { diffDays, range } from "./dates";

const challengeDays = (start: string, end: string) => range(start, diffDays(end, start) + 1);

describe("challenge heatmap dates", () => {
  it("maps all 21 days across December and January, including both endpoints", () => {
    const days = challengeDays("2026-12-15", "2027-01-04");
    expect(days).toHaveLength(21);
    expect(days[0]).toBe("2026-12-15");
    expect(days[16]).toBe("2026-12-31");
    expect(days[17]).toBe("2027-01-01");
    expect(days[20]).toBe("2027-01-04");
  });

  it("maps all 30 days across February and March without skipping month boundaries", () => {
    const days = challengeDays("2026-02-01", "2026-03-02");
    expect(days).toHaveLength(30);
    expect(days[0]).toBe("2026-02-01");
    expect(days[27]).toBe("2026-02-28");
    expect(days[28]).toBe("2026-03-01");
    expect(days[29]).toBe("2026-03-02");
  });

  it("maps all 75 days across a year boundary without a cap", () => {
    const days = challengeDays("2026-11-18", "2027-01-31");
    expect(days).toHaveLength(75);
    expect(days[0]).toBe("2026-11-18");
    expect(days[12]).toBe("2026-11-30");
    expect(days[13]).toBe("2026-12-01");
    expect(days[43]).toBe("2026-12-31");
    expect(days[44]).toBe("2027-01-01");
    expect(days[74]).toBe("2027-01-31");
  });
});
