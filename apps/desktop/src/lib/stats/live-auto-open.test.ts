import { describe, expect, it } from "bun:test";
import type {
  DashboardLayout,
  DashboardWidget,
} from "@/lib/stats/dashboard/layout";
import type { LiveBoard } from "@/lib/stats/live-view";
import type { LiveScoreboard } from "@/types/generated/LiveScoreboard";
import { liveAutoOpenPath, liveMatchToOpen, liveTabId } from "./live-auto-open";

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
  it("opens a match at hero select and once it is in progress", () => {
    expect(liveMatchToOpen(live({ phase: "pregame" }))).toBe("38201445");
    expect(liveMatchToOpen(live({}))).toBe("38201445");
  });

  it("ignores a closed game, a finished match, a missing bridge and bot matches", () => {
    expect(liveMatchToOpen(live({ phase: null }))).toBeNull();
    expect(liveMatchToOpen(live({ phase: "ended" }))).toBeNull();
    expect(liveMatchToOpen(live({ board: null }))).toBeNull();
    expect(liveMatchToOpen(live({ matchId: null }))).toBeNull();
  });
});

const layout = (tabs: DashboardLayout["tabs"]): DashboardLayout => ({
  version: 1,
  tabs,
});

const widget = (panel: string): DashboardWidget => ({
  id: panel,
  title: "",
  w: 12,
  h: null,
  source: { kind: "panel", panel },
});

describe("liveTabId", () => {
  it("finds a renamed tab by its live scoreboard", () => {
    const tabs = layout([
      { id: "tab-1", title: "Mine", icon: "chart", widgets: [] },
      {
        id: "tab-2",
        title: "Now",
        icon: "radio",
        widgets: [widget("liveScoreboard")],
      },
    ]);
    expect(liveTabId(tabs)).toBe("tab-2");
  });

  it("finds nothing once the live scoreboard is removed", () => {
    expect(
      liveTabId(layout([{ id: "a", title: null, icon: "chart", widgets: [] }])),
    ).toBeNull();
  });

  it("skips a mixed tab, which shows no Live toolbar to turn auto-open off", () => {
    expect(
      liveTabId(
        layout([
          {
            id: "mixed",
            title: null,
            icon: "radio",
            widgets: [widget("liveScoreboard"), widget("recentMatches")],
          },
        ]),
      ),
    ).toBeNull();
  });

  it("uses the built-in tabs for an empty layout", () => {
    expect(liveTabId(layout([]))).toBe("live");
  });
});

describe("liveAutoOpenPath", () => {
  const tabs = layout([]);
  const home = { pathname: "/", search: "" };

  it("opens the Live tab for a new match", () => {
    expect(liveAutoOpenPath("38201445", "1", tabs, home, false)).toBe(
      "/stats?tab=live",
    );
  });

  it("leaves the player where they went during the same match", () => {
    expect(
      liveAutoOpenPath("38201445", "38201445", tabs, home, false),
    ).toBeNull();
  });

  it("stays put while the settings editor holds unapplied drafts", () => {
    expect(liveAutoOpenPath("38201445", "1", tabs, home, true)).toBeNull();
  });

  it("stays put on the Live tab or without one", () => {
    expect(
      liveAutoOpenPath(
        "38201445",
        null,
        tabs,
        { pathname: "/stats", search: "?tab=live" },
        false,
      ),
    ).toBeNull();
    expect(
      liveAutoOpenPath(
        "38201445",
        null,
        layout([{ id: "a", title: null, icon: "chart", widgets: [] }]),
        home,
        false,
      ),
    ).toBeNull();
  });
});
