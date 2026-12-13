import { describe, expect, it } from "bun:test";
import { nextTimers } from "./map-timers";

const inSecondsOf = (clock: number, id: string) =>
  nextTimers(clock).find((timer) => timer.id === id)?.inSeconds;

describe("nextTimers", () => {
  it("counts down to the bridge buffs every five minutes on the clock", () => {
    expect(inSecondsOf(258, "powerups")).toBe(42);
    expect(inSecondsOf(300, "powerups")).toBe(300);
    expect(inSecondsOf(1_190, "powerups")).toBe(10);
  });

  it("starts the urn at 10:00, then every five minutes", () => {
    expect(inSecondsOf(0, "urn")).toBe(600);
    expect(inSecondsOf(610, "urn")).toBe(290);
  });

  it("drops a first spawn once its time has passed", () => {
    expect(inSecondsOf(100, "largeCamps")).toBe(380);
    expect(inSecondsOf(500, "largeCamps")).toBeUndefined();
  });

  it("lists the soonest first", () => {
    const soonest = nextTimers(250).map((timer) => timer.inSeconds);
    expect(soonest).toEqual([...soonest].sort((a, b) => a - b));
  });
});
