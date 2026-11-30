import { useEffect, useRef } from "react";
import { useLocation, useNavigate } from "react-router";
import { useFeatureEnabled } from "@/hooks/use-feature-enabled";
import { useLiveMatchDetection } from "@/hooks/use-live-match";
import { useGameRunning } from "@/hooks/use-mod-health";
import { hasUnappliedDrafts } from "@/lib/performance/editor/unapplied-drafts";
import { usePersistedStore } from "@/lib/store";
import { parseLayout } from "@/lib/stats/dashboard/layout";
import {
  liveAutoOpenPath,
  liveMatchToOpen,
  liveTabId,
} from "@/lib/stats/live-auto-open";
import { liveBoard } from "@/lib/stats/live-view";

/**
 * Takes the app to the Live tab once per match when one starts. Router
 * navigation only: the window is never raised, since the player is in game.
 */
export const LiveAutoOpenRenderer = () => {
  const statsEnabled = useFeatureEnabled("stats");
  const autoOpenLive = usePersistedStore((state) => state.autoOpenLive);
  const hasLiveTab = usePersistedStore(
    (state) => liveTabId(parseLayout(state.statsDashboard).layout) !== null,
  );
  const gameRunning = useGameRunning();
  const enabled = statsEnabled && autoOpenLive && hasLiveTab && gameRunning;
  const { data } = useLiveMatchDetection(enabled, true);
  const candidate = liveMatchToOpen(liveBoard(data, gameRunning, Date.now()));
  const handled = useRef<string | null>(null);
  // Both change identity on every route change; refs keep the effect on the match.
  const navigate = useNavigate();
  const navigateRef = useRef(navigate);
  navigateRef.current = navigate;
  const location = useLocation();
  const locationRef = useRef(location);
  locationRef.current = location;

  useEffect(() => {
    if (!enabled || candidate === null) return;
    const path = liveAutoOpenPath(
      candidate,
      handled.current,
      parseLayout(usePersistedStore.getState().statsDashboard).layout,
      locationRef.current,
      hasUnappliedDrafts(),
    );
    handled.current = candidate;
    if (path !== null) navigateRef.current(path);
  }, [enabled, candidate]);

  return null;
};
