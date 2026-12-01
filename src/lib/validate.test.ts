import { describe, expect, it } from "vitest";
import { parsePages, parseSetValue, isDate } from "./validate";
describe("reading pages", () => {
  it("rejects zero and negatives", () => { expect(parsePages("0")).toBeNull(); expect(parsePages("-3")).toBeNull(); });
  it("rejects fractions and text", () => { expect(parsePages("2.5")).toBeNull(); expect(parsePages("abc")).toBeNull(); });
  it("accepts positive whole pages", () => expect(parsePages("12")).toBe(12));
});
describe("workout set values", () => {
  it("rejects negatives", () => expect(parseSetValue("-1")).toBeNull());
  it("accepts zero and decimals", () => { expect(parseSetValue("0")).toBe(0); expect(parseSetValue("7.5")).toBe(7.5); });
});
describe("dates", () => { it("validates ISO dates", () => { expect(isDate("2026-12-01")).toBe(true); expect(isDate("12/01/2026")).toBe(false); }); });
