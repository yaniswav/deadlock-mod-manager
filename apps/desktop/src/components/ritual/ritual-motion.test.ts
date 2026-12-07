import { describe, expect, it } from "bun:test";
import { stagger } from "./ritual-motion";

describe("stagger", () => {
  it("starts at the given delay and shrinks every gap", () => {
    const delays = [0, 1, 2, 3, 4].map((index) => stagger(index, 100));
    expect(delays[0]).toBe(100);
    const gaps = delays
      .slice(1)
      .map((delay, index) => delay - (delays[index] ?? 0));
    expect(gaps[0]).toBe(80);
    for (let at = 1; at < gaps.length; at++) {
      expect(gaps[at] ?? 0).toBeLessThan(gaps[at - 1] ?? 0);
    }
  });
});
