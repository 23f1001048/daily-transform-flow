import { describe, expect, it } from "vitest";
import { bookStatus } from "./books";

describe("bookStatus", () => {
  it("treats an unarchived book without a completion date as active", () => {
    expect(bookStatus({ archived: false, completed_on: null })).toBe("active");
  });

  it("treats an unarchived book with a completion date as completed", () => {
    expect(bookStatus({ archived: false, completed_on: "2026-12-17" })).toBe("completed");
  });

  it("keeps archive as the visible state without discarding completion metadata", () => {
    const book = { archived: true, completed_on: "2026-12-17" };
    expect(bookStatus(book)).toBe("archived");
    expect(book.completed_on).toBe("2026-12-17");
  });
});
