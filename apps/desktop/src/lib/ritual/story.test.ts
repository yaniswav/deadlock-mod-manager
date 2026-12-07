import { describe, expect, it } from "bun:test";
import { turnPage } from "./story";

describe("turnPage", () => {
  it("stops at the first and last page instead of wrapping", () => {
    expect(turnPage(0, 5, -1)).toBe(0);
    expect(turnPage(4, 5, 1)).toBe(4);
    expect(turnPage(2, 5, 1)).toBe(3);
  });
});
