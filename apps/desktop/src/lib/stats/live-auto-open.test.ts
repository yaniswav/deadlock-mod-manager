import { describe, expect, it } from "bun:test";
import type {
  DashboardLayout,
  DashboardWidget,
} from "@/lib/stats/dashboard/layout";
import type { LiveBoard } from "@/lib/stats/live-view";
import type { LiveScoreboard } from "@/types/generated/LiveScoreboard";
import {
  createLiveAutoOpen,
  liveMatchToOpen,
  liveTabId,
} from "./live-auto-open";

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

describe("createLiveAutoOpen", () => {
  const tabs = layout([]);
  const home = { pathname: "/", search: "" };
  const LIVE = "/stats?tab=live";

  it("opens the Live tab for a new match, from anywhere but the Live tab", () => {
    expect(createLiveAutoOpen()("38201445", tabs, home, false)).toBe(LIVE);
    expect(
      createLiveAutoOpen()(
        "38201445",
        tabs,
        { pathname: "/stats", search: "?tab=overview" },
        false,
      ),
    ).toBe(LIVE);
  });

  it("opens each match once, even across a gap in the board", () => {
    const autoOpen = createLiveAutoOpen();
    const steps = ["A", null, "A", "B", "B"].map((match) =>
      autoOpen(match, tabs, home, false),
    );
    expect(steps).toEqual([LIVE, null, null, LIVE, null]);
  });

  it("stays put for the whole match while an editor holds unsaved edits", () => {
    const autoOpen = createLiveAutoOpen();
    expect(autoOpen("A", tabs, home, true)).toBeNull();
    expect(autoOpen("A", tabs, home, false)).toBeNull();
    expect(autoOpen("B", tabs, home, false)).toBe(LIVE);
  });

  it("stays on Companion, which shows the match itself", () => {
    expect(
      createLiveAutoOpen()(
        "38201445",
        tabs,
        { pathname: "/companion", search: "" },
        false,
      ),
    ).toBeNull();
  });

  it("stays put on the Live tab or without one", () => {
    expect(
      createLiveAutoOpen()(
        "38201445",
        tabs,
        { pathname: "/stats", search: "?tab=live" },
        false,
      ),
    ).toBeNull();
    expect(
      createLiveAutoOpen()(
        "38201445",
        layout([{ id: "a", title: null, icon: "chart", widgets: [] }]),
        home,
        false,
      ),
    ).toBeNull();
  });
});
