import {
  DEFAULT_LAYOUT,
  type DashboardLayout,
  tabPanelId,
} from "@/lib/stats/dashboard/layout";
import { COMPANION_PATH } from "@/lib/hub/hub-view";
import type { LiveBoard } from "@/lib/stats/live-view";

/** The match to open the Live tab for: a lobby in hero select or in progress, with a board to show. */
export const liveMatchToOpen = (live: LiveBoard): string | null =>
  live.board &&
  (live.phase === "pregame" || live.phase === "inProgress") &&
  live.matchId !== null
    ? live.matchId
    : null;

/**
 * The tab devoted to the live scoreboard, which a customised layout may have
 * renamed or dropped. Only such a tab shows the Live toolbar and its switch.
 */
export const liveTabId = (layout: DashboardLayout): string | null =>
  (layout.tabs.length > 0 ? layout : DEFAULT_LAYOUT).tabs.find(
    (tab) => tabPanelId(tab) === "liveScoreboard",
  )?.id ?? null;

/**
 * Where to take the app as the live match changes, or `null` to stay put. Each
 * match is handled once, so leaving the Live tab during that match is never
 * undone. Leaving the page would drop unapplied editor drafts, so they keep the
 * app where it is for that match. The hub shows the match itself.
 */
export const createLiveAutoOpen = () => {
  let handled: string | null = null;
  return (
    match: string | null,
    layout: DashboardLayout,
    location: { pathname: string; search: string },
    unappliedDrafts: boolean,
  ): string | null => {
    if (match === null || match === handled) return null;
    handled = match;
    if (unappliedDrafts) return null;
    const tab = liveTabId(layout);
    if (tab === null || location.pathname === COMPANION_PATH) return null;
    if (
      location.pathname === "/stats" &&
      new URLSearchParams(location.search).get("tab") === tab
    ) {
      return null;
    }
    return `/stats?tab=${encodeURIComponent(tab)}`;
  };
};
