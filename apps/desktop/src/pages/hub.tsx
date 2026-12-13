import { useQuery } from "@tanstack/react-query";
import { lazy, Suspense, useEffect } from "react";
import { HubBody } from "@/components/hub/hub-body";
import { useFeatureEnabled } from "@/hooks/use-feature-enabled";
import { useLiveMatchDetection } from "@/hooks/use-live-match";
import { useGameRunning } from "@/hooks/use-mod-health";
import { STALE_TIME_POLL } from "@/lib/query-constants";
import { liveBoard } from "@/lib/stats/live-view";
import logger from "@/lib/logger";
import { getGameActivity, setHubMonitoring } from "@/lib/tauri-commands";

// Development builds only: Live tab fixtures for the Hub. Production builds drop the import.
const HubMockSwitch = import.meta.env.DEV
  ? lazy(() =>
      import("@/components/hub/hub-mock-switch").then((module) => ({
        default: module.HubMockSwitch,
      })),
    )
  : null;

/** One page that follows the game: ready to play, between matches, in a match. */
const Hub = () => {
  const gameRunning = useGameRunning();
  useEffect(() => {
    if (!gameRunning) return;
    const monitor = (desired: boolean) =>
      setHubMonitoring(desired).catch((error) => {
        logger.withError(error).warn("Could not watch the game for the hub");
      });
    void monitor(true);
    return () => void monitor(false);
  }, [gameRunning]);
  // Same key as the Squads status publisher, so both read one poll.
  const activity = useQuery({
    queryKey: ["game-activity"],
    queryFn: getGameActivity,
    refetchInterval: STALE_TIME_POLL,
    enabled: gameRunning,
  });
  const statsEnabled = useFeatureEnabled("stats");
  const status = useLiveMatchDetection(statsEnabled).data;
  const real = (
    <HubBody
      gameRunning={gameRunning}
      live={liveBoard(status, gameRunning, Date.now())}
      phase={activity.data?.sandbox ? "sandbox" : activity.data?.phase}
      statsEnabled={statsEnabled}
    />
  );

  return HubMockSwitch ? (
    <Suspense fallback={real}>
      <HubMockSwitch
        real={real}
        renderHub={(inputs) => <HubBody {...inputs} statsEnabled />}
      />
    </Suspense>
  ) : (
    real
  );
};

export default Hub;
