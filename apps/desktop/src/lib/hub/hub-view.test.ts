import { describe, expect, it } from "bun:test";
import type { LiveBoard } from "@/lib/stats/live-view";
import type { LiveScoreboard } from "@/types/generated/LiveScoreboard";
import { hubView, offersManualCompanion } from "./hub-view";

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

  it("points to the match from hero select, with or without a lobby line", () => {
    expect(
      hubView(true, "hideout", {
        phase: "pregame",
        board: BOARD,
        matchId: "1",
      }),
    ).toEqual({ kind: "match" });
    expect(hubView(true, "match", NO_MATCH)).toEqual({ kind: "match" });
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

  it("shows the sandbox between matches, not as a match", () => {
    expect(hubView(true, "sandbox", NO_MATCH)).toEqual({
      kind: "between",
      phase: "sandbox",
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

describe("offersManualCompanion", () => {
  it("offers the manual cards outside a match", () => {
    expect(offersManualCompanion({ kind: "ready" }, NO_MATCH)).toBe(true);
  });

  it("offers them in a match the HUD mod does not report", () => {
    expect(
      offersManualCompanion(
        { kind: "match" },
        { ...NO_MATCH, phase: "inProgress" },
      ),
    ).toBe(true);
  });

  it("leaves a reported match to the live cards", () => {
    expect(
      offersManualCompanion(
        { kind: "match" },
        { phase: "inProgress", board: BOARD, matchId: "1" },
      ),
    ).toBe(false);
  });
});
