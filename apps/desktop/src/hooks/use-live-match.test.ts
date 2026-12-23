import { describe, expect, it, mock } from "bun:test";
import type { LiveMatchStatus } from "@/types/generated/LiveMatchStatus";

// Its toasts pull in the UI package, which these tests cannot load.
mock.module("@/hooks/use-mod-health", () => ({ useGameRunning: () => false }));

const { liveMatchOptions } = await import("./use-live-match");

const query = (phase: "inProgress" | "ended" | null) => {
  const data: LiveMatchStatus = {
    consoleLogAvailable: true,
    queuedSince: null,
    current: phase && { matchId: "1", lobbyId: "2", phase },
    recentMatchIds: [],
    scoreboard: null,
    lastMatch: null,
    matchmaking: "idle",
  };
  return { state: { data } };
};

describe("liveMatchOptions", () => {
  it("reads on after the game closes until its end screen is gone", () => {
    const { enabled, refetchInterval } = liveMatchOptions(false);
    expect(enabled(query("ended"))).toBe(true);
    expect(refetchInterval(query("ended"))).toBe(2_000);
    for (const over of [query("inProgress"), query(null)]) {
      expect(enabled(over)).toBe(false);
      expect(refetchInterval(over)).toBe(false);
    }
  });
});
