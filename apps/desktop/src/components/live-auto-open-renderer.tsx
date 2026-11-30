import { useEffect, useMemo, useRef, useState } from "react";
import { useLocation, useNavigate } from "react-router";
import { useFeatureEnabled } from "@/hooks/use-feature-enabled";
import { useLiveMatchDetection } from "@/hooks/use-live-match";
import { useGameRunning } from "@/hooks/use-mod-health";
import { hasUnappliedDrafts } from "@/lib/performance/editor/unapplied-drafts";
import { usePersistedStore } from "@/lib/store";
import { parseLayout } from "@/lib/stats/dashboard/layout";
import {
  createLiveAutoOpen,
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
  const dashboard = usePersistedStore((state) => state.statsDashboard);
  const layout = useMemo(() => parseLayout(dashboard).layout, [dashboard]);
  const gameRunning = useGameRunning();
  const enabled =
    statsEnabled && autoOpenLive && liveTabId(layout) !== null && gameRunning;
  const { data } = useLiveMatchDetection(enabled, true);
  const candidate = liveMatchToOpen(liveBoard(data, gameRunning, Date.now()));
  const [autoOpen] = useState(createLiveAutoOpen);
  // These change identity on route and store changes; refs keep the effect on the match.
  const layoutRef = useRef(layout);
  layoutRef.current = layout;
  const navigate = useNavigate();
  const navigateRef = useRef(navigate);
  navigateRef.current = navigate;
  const location = useLocation();
  const locationRef = useRef(location);
  locationRef.current = location;

  useEffect(() => {
    if (!enabled) return;
    const path = autoOpen(
      candidate,
      layoutRef.current,
      locationRef.current,
      hasUnappliedDrafts(),
    );
    if (path !== null) navigateRef.current(path);
  }, [enabled, candidate, autoOpen]);

  return null;
};
