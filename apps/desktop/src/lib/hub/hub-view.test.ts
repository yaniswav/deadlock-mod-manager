import { describe, expect, it } from "bun:test";
import type { LiveBoard } from "@/lib/stats/live-view";
import type { LiveScoreboard } from "@/types/generated/LiveScoreboard";
import { hubView } from "./hub-view";

const BOARD: LiveScoreboard = {
  clockSeconds: 600,
  friendly: [],
  enemy: [],
  team: "hiddenKing",
  reportedAt: 1_700_000_000_000,
};

const NO_MATCH: LiveBoard = { phase: null, board: null, matchId: null };

describe("hubView", () => {
  it("offers to play while the game is closed, whatever the log last said", () => {
    expect(
      hubView(false, "match", { ...NO_MATCH, phase: "inProgress" }),
    ).toEqual({ kind: "ready" });
  });

  it("shows the match from hero select, with the board once the bridge reports", () => {
    expect(
      hubView(true, "hideout", {
        phase: "pregame",
        board: BOARD,
        matchId: "1",
      }),
    ).toEqual({ kind: "match", board: BOARD });
    expect(hubView(true, "match", NO_MATCH)).toEqual({
      kind: "match",
      board: null,
    });
  });

  it("shows a bot match from the bridge's board, which no lobby line announces", () => {
    expect(hubView(true, "match", NO_MATCH, BOARD)).toEqual({
      kind: "match",
      board: BOARD,
    });
  });

  it("goes back between matches once the match ended", () => {
    expect(
      hubView(true, "match", { phase: "ended", board: BOARD, matchId: "1" }),
    ).toEqual({ kind: "between", phase: "unknown" });
    expect(hubView(true, "hideout", NO_MATCH)).toEqual({
      kind: "between",
      phase: "hideout",
    });
    expect(hubView(true, "queue", NO_MATCH)).toEqual({
      kind: "between",
      phase: "queue",
    });
  });

  it("stays in game when the phase cannot be read", () => {
    for (const phase of ["unknown", "notRunning", undefined] as const) {
      expect(hubView(true, phase, NO_MATCH)).toEqual({
        kind: "between",
        phase: "unknown",
      });
    }
  });
});
