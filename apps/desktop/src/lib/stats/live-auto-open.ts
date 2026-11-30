import {
  DEFAULT_LAYOUT,
  type DashboardLayout,
} from "@/lib/stats/dashboard/layout";
import type { LiveBoard } from "@/lib/stats/live-view";

/** The match to open the Live tab for: a new lobby in hero select or in progress, with a board to show. */
export const liveMatchToOpen = (
  live: LiveBoard,
  handled: string | null,
): string | null =>
  live.board &&
  (live.phase === "pregame" || live.phase === "inProgress") &&
  live.matchId !== null &&
  live.matchId !== handled
    ? live.matchId
    : null;

/** The tab holding the live scoreboard, which a customised layout may have renamed or dropped. */
export const liveTabId = (layout: DashboardLayout): string | null =>
  (layout.tabs.length > 0 ? layout : DEFAULT_LAYOUT).tabs.find((tab) =>
    tab.widgets.some(
      (widget) =>
        widget.source.kind === "panel" &&
        widget.source.panel === "liveScoreboard",
    ),
  )?.id ?? null;
