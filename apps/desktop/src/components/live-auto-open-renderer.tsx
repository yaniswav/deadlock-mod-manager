import { useEffect, useRef } from "react";
import { useLocation, useNavigate } from "react-router";
import { useFeatureEnabled } from "@/hooks/use-feature-enabled";
import { useLiveMatchDetection } from "@/hooks/use-live-match";
import { useGameRunning } from "@/hooks/use-mod-health";
import { usePersistedStore } from "@/lib/store";
import { parseLayout } from "@/lib/stats/dashboard/layout";
import { liveMatchToOpen, liveTabId } from "@/lib/stats/live-auto-open";
import { liveBoard } from "@/lib/stats/live-view";

/**
 * Takes the app to the Live tab once per match when one starts. Router
 * navigation only: the window is never raised, since the player is in game.
 */
export const LiveAutoOpenRenderer = () => {
  const statsEnabled = useFeatureEnabled("stats");
  const autoOpenLive = usePersistedStore((state) => state.autoOpenLive);
  const enabled = statsEnabled && autoOpenLive;
  const { data } = useLiveMatchDetection(enabled, true);
  const gameRunning = useGameRunning();
  // Not compared with the handled match here: the id can be known before the
  // phase and board allow opening, and the effect must run again once they do.
  const candidate = liveMatchToOpen(
    liveBoard(data, gameRunning, Date.now()),
    null,
  );
  const handled = useRef<string | null>(null);
  // Both change identity on every route change; refs keep the effect on the match.
  const navigate = useNavigate();
  const navigateRef = useRef(navigate);
  navigateRef.current = navigate;
  const location = useLocation();
  const locationRef = useRef(location);
  locationRef.current = location;

  useEffect(() => {
    if (!enabled || candidate === null || candidate === handled.current) {
      return;
    }
    handled.current = candidate;
    const tab = liveTabId(
      parseLayout(usePersistedStore.getState().statsDashboard).layout,
    );
    if (tab === null) return;
    const { pathname, search } = locationRef.current;
    if (
      pathname === "/stats" &&
      new URLSearchParams(search).get("tab") === tab
    ) {
      return;
    }
    navigateRef.current(`/stats?tab=${encodeURIComponent(tab)}`);
  }, [enabled, candidate]);

  return null;
};
