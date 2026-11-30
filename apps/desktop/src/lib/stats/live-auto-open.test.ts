import { describe, expect, it } from "bun:test";
import type { DashboardLayout } from "@/lib/stats/dashboard/layout";
import type { LiveBoard } from "@/lib/stats/live-view";
import type { LiveScoreboard } from "@/types/generated/LiveScoreboard";
import { liveMatchToOpen, liveTabId } from "./live-auto-open";

const BOARD: LiveScoreboard = {
  clockSeconds: 600,
  friendly: [],
  enemy: [],
  team: "hiddenKing",
  reportedAt: 1_700_000_000_000,
};

const live = (values: Partial<LiveBoard>): LiveBoard => ({
  phase: "inProgress",
  board: BOARD,
  matchId: "38201445",
  ...values,
});

describe("liveMatchToOpen", () => {
  it("opens a new match at hero select and once it is in progress", () => {
    expect(liveMatchToOpen(live({ phase: "pregame" }), null)).toBe("38201445");
    expect(liveMatchToOpen(live({}), "1")).toBe("38201445");
  });

  it("opens each match once", () => {
    expect(liveMatchToOpen(live({}), "38201445")).toBeNull();
  });

  it("ignores a closed game, a finished match, a missing bridge and bot matches", () => {
    expect(liveMatchToOpen(live({ phase: null }), null)).toBeNull();
    expect(liveMatchToOpen(live({ phase: "ended" }), null)).toBeNull();
    expect(liveMatchToOpen(live({ board: null }), null)).toBeNull();
    expect(liveMatchToOpen(live({ matchId: null }), null)).toBeNull();
  });
});

const layout = (tabs: DashboardLayout["tabs"]): DashboardLayout => ({
  version: 1,
  tabs,
});

describe("liveTabId", () => {
  it("finds a renamed tab by its live scoreboard", () => {
    const tabs = layout([
      { id: "tab-1", title: "Mine", icon: "chart", widgets: [] },
      {
        id: "tab-2",
        title: "Now",
        icon: "radio",
        widgets: [
          {
            id: "w",
            title: "",
            w: 12,
            h: null,
            source: { kind: "panel", panel: "liveScoreboard" },
          },
        ],
      },
    ]);
    expect(liveTabId(tabs)).toBe("tab-2");
  });

  it("finds nothing once the live scoreboard is removed", () => {
    expect(
      liveTabId(layout([{ id: "a", title: null, icon: "chart", widgets: [] }])),
    ).toBeNull();
  });

  it("uses the built-in tabs for an empty layout", () => {
    expect(liveTabId(layout([]))).toBe("live");
  });
});
