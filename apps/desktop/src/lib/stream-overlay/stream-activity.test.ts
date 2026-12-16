import { describe, expect, it } from "bun:test";
import {
  ACTIVITY_LIMIT,
  type StreamActivity,
  withActivity,
} from "./stream-activity";

const entry = (at: number): StreamActivity => ({
  at,
  kind: "voteStarted",
  hero: "Haze",
  auto: false,
});

describe("withActivity", () => {
  it("puts the newest entry first", () => {
    expect(withActivity([entry(1)], entry(2)).map((e) => e.at)).toEqual([2, 1]);
  });

  it("keeps only the latest entries", () => {
    const full = Array.from({ length: ACTIVITY_LIMIT }, (_, i) => entry(i));
    const next = withActivity(full, entry(99));
    expect(next).toHaveLength(ACTIVITY_LIMIT);
    expect(next[0]?.at).toBe(99);
  });
});
