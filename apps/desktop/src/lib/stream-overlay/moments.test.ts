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
    expect(kinds(track({ kills: null }), frame({ kills: 2 }))).toEqual([]);
    expect(
      kinds(
        track({ phase: "postgame", deaths: 1, kills: 1 }),
        frame({ phase: "postgame", deaths: 2, kills: 2 }),
      ),
    ).toEqual([]);
  });

  it("fires matchStart on entering a match and matchEnd on reaching the end screen", () => {
    expect(kinds(track({ phase: "loading" }), frame())).toEqual(["matchStart"]);
    expect(kinds(track(), frame({ phase: "postgame" }))).toEqual(["matchEnd"]);
    expect(kinds(track(), frame({ phase: "menu" }))).toEqual([]);
    expect(kinds(track({ phase: "menu" }), frame())).toEqual([]);
  });

  it("fires a kill with the new count", () => {
    const { moments } = nextMoments(track({ kills: 4 }), frame({ kills: 5 }));
    expect(moments).toEqual([{ kind: "kill", count: 5 }]);
  });

  it("fires a multi-kill for two kills in one update", () => {
    const { moments } = nextMoments(track({ kills: 1 }), frame({ kills: 3 }));
    expect(moments).toEqual([{ kind: "multiKill", count: 2 }]);
  });

  it("fires a multi-kill for kills close together, and a plain kill after the window", () => {
    const first = nextMoments(track(), frame({ kills: 1, at: 100_000 }));
    const close = nextMoments(first.track, frame({ kills: 2, at: 105_000 }));
    expect(close.moments).toEqual([{ kind: "multiKill", count: 2 }]);
    const third = nextMoments(close.track, frame({ kills: 3, at: 110_000 }));
    expect(third.moments).toEqual([{ kind: "multiKill", count: 3 }]);
    const late = nextMoments(
      third.track,
      frame({ kills: 4, at: 110_001 + MULTI_KILL_WINDOW_MS }),
    );
    expect(late.moments).toEqual([{ kind: "kill", count: 4 }]);
  });

  it("fires no second kill when the count dips and recovers", () => {
    const dip = nextMoments(track({ kills: 5 }), frame({ kills: 4 }));
    expect(dip.moments).toEqual([]);
    expect(kinds(dip.track, frame({ kills: 5 }))).toEqual([]);
  });

  it("keeps assists off until their count is trusted", () => {
    expect(kinds(track({ assists: 1 }), frame({ assists: 2 }))).toEqual([]);
    expect(kinds(track({ assists: 1 }), frame({ assists: 2 }), true)).toEqual([
      "assist",
    ]);
  });

  it("shows a death before a kill landed in the same update", () => {
    expect(kinds(track(), frame({ kills: 1, deaths: 1 }))).toEqual([
      "death",
      "kill",
    ]);
  });
});
