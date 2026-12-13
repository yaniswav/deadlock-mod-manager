import { useEffect, useRef } from "react";
import { useLocation, useNavigate } from "react-router";
import { useQuery } from "@tanstack/react-query";
import { isGameRunning } from "@/lib/tauri-commands";
import { COMPANION_PATH } from "@/lib/hub/hub-view";
import { hasUnappliedDrafts } from "@/lib/performance/editor/unapplied-drafts";
import { usePersistedStore } from "@/lib/store";

/**
 * Takes the app to the hub when the game starts, under the Live tab's
 * auto-open switch. Router navigation only: the window is never raised.
 */
export const HubAutoOpen = () => {
  const autoOpen = usePersistedStore((state) => state.autoOpenLive);
  const gamePath = usePersistedStore((state) => state.gamePath);
  // useGameRunning's key and cadence, but undefined until the first check, so
  // a game already running when the app opens is not a start.
  const { data: gameRunning } = useQuery({
    queryKey: ["is-game-running"],
    queryFn: isGameRunning,
    enabled: !!gamePath,
    staleTime: 5000,
  });
  const wasRunning = useRef<boolean | undefined>(undefined);
  // These change identity on every route; refs keep the effect on the game.
  const navigate = useNavigate();
  const navigateRef = useRef(navigate);
  navigateRef.current = navigate;
  const location = useLocation();
  const pathRef = useRef(location.pathname);
  pathRef.current = location.pathname;

  useEffect(() => {
    if (gameRunning === undefined) return;
    const started = gameRunning && wasRunning.current === false;
    wasRunning.current = gameRunning;
    if (!started || !autoOpen || hasUnappliedDrafts()) return;
    if (pathRef.current !== COMPANION_PATH) navigateRef.current(COMPANION_PATH);
  }, [gameRunning, autoOpen]);

  return null;
};
