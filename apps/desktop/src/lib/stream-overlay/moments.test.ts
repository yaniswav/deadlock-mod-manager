import { describe, expect, it } from "bun:test";
import {
  MULTI_KILL_WINDOW_MS,
  type MomentFrame,
  type MomentTrack,
  nextMoments,
} from "./moments";

const frame = (overrides: Partial<MomentFrame> = {}): MomentFrame => ({
  phase: "match",
  kills: 0,
  streak: 0,
  deaths: 0,
  assists: 0,
  at: 100_000,
  ...overrides,
});

const track = (overrides: Partial<MomentTrack> = {}): MomentTrack => ({
  ...frame({ at: 90_000 }),
  run: 0,
  lastKillAt: Number.NEGATIVE_INFINITY,
  ...overrides,
});

const kinds = (
  before: MomentTrack | null,
  after: MomentFrame,
  assistsTrusted?: boolean,
) => nextMoments(before, after, assistsTrusted).moments.map((m) => m.kind);

describe("nextMoments", () => {
  it("fires nothing on the first frame it sees", () => {
    expect(kinds(null, frame({ deaths: 4, kills: 3 }))).toEqual([]);
  });

  it("fires a death with the new count when deaths go up in a match", () => {
    const { moments } = nextMoments(track({ deaths: 2 }), frame({ deaths: 3 }));
    expect(moments).toEqual([{ kind: "death", count: 3 }]);
  });

  it("ignores counts that appear, reset or change outside a match", () => {
    expect(kinds(track({ deaths: null }), frame({ deaths: 1 }))).toEqual([]);
    expect(kinds(track({ deaths: 5 }), frame({ deaths: 0 }))).toEqual([]);
    expect(kinds(track({ streak: null }), frame({ streak: 2 }))).toEqual([]);
    expect(
      kinds(
        track({ phase: "postgame", deaths: 1, streak: 1 }),
        frame({ phase: "postgame", deaths: 2, streak: 2 }),
      ),
    ).toEqual([]);
  });

  it("fires matchStart on entering a match and matchEnd on reaching the end screen", () => {
    expect(kinds(track({ phase: "loading" }), frame())).toEqual(["matchStart"]);
    expect(kinds(track(), frame({ phase: "postgame" }))).toEqual(["matchEnd"]);
    expect(kinds(track(), frame({ phase: "menu" }))).toEqual([]);
    expect(kinds(track({ phase: "menu" }), frame())).toEqual([]);
  });

  it("fires a kill with the new count when the kill streak goes up", () => {
    const { moments } = nextMoments(
      track({ kills: 4, streak: 0 }),
      frame({ kills: 5, streak: 1 }),
    );
    expect(moments).toEqual([{ kind: "kill", count: 5 }]);
  });

  it("fires nothing when the top bar catches up on kills already shown", () => {
    expect(kinds(track({ kills: 3 }), frame({ kills: 8 }))).toEqual([]);
  });

  it("fires no kill without a kill streak, or when it resets on a death", () => {
    expect(
      kinds(track({ streak: null }), frame({ kills: 2, streak: null })),
    ).toEqual([]);
    expect(kinds(track({ streak: 4 }), frame({ streak: 0 }))).toEqual([]);
  });

  it("fires a multi-kill for two kills in one update", () => {
    const { moments } = nextMoments(
      track({ streak: 1 }),
      frame({ kills: 3, streak: 3 }),
    );
    expect(moments).toEqual([{ kind: "multiKill", count: 2 }]);
  });

  it("fires a multi-kill for kills close together, and a plain kill after the window", () => {
    const first = nextMoments(track(), frame({ streak: 1, at: 100_000 }));
    const close = nextMoments(first.track, frame({ streak: 2, at: 105_000 }));
    expect(close.moments).toEqual([{ kind: "multiKill", count: 2 }]);
    const third = nextMoments(close.track, frame({ streak: 3, at: 110_000 }));
    expect(third.moments).toEqual([{ kind: "multiKill", count: 3 }]);
    const late = nextMoments(
      third.track,
      frame({ kills: 4, streak: 4, at: 110_001 + MULTI_KILL_WINDOW_MS }),
    );
    expect(late.moments).toEqual([{ kind: "kill", count: 4 }]);
  });

  it("keeps assists off until their count is trusted", () => {
    expect(kinds(track({ assists: 1 }), frame({ assists: 2 }))).toEqual([]);
    expect(kinds(track({ assists: 1 }), frame({ assists: 2 }), true)).toEqual([
      "assist",
    ]);
  });

  it("shows a death before a kill landed in the same update", () => {
    expect(kinds(track(), frame({ streak: 1, deaths: 1 }))).toEqual([
      "death",
      "kill",
    ]);
  });
});
