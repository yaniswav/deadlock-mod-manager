import { useQuery } from "@tanstack/react-query";
import { Button } from "@deadlock-mods/ui/components/button";
import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { CompanionManual } from "@/components/companion/companion-manual";
import { HubFriends } from "@/components/hub/hub-friends";
import { HubLaunch } from "@/components/hub/hub-launch";
import { HubMatch } from "@/components/hub/hub-match";
import { HubRecap } from "@/components/hub/hub-recap";
import { HubRitual } from "@/components/hub/hub-ritual";
import PageTitle from "@/components/shared/page-title";
import { WardrobeEntry } from "@/components/wardrobe/wardrobe-entry";
import { useFeatureEnabled } from "@/hooks/use-feature-enabled";
import { useLiveMatchDetection } from "@/hooks/use-live-match";
import { useGameRunning } from "@/hooks/use-mod-health";
import { hubView, offersManualCompanion } from "@/lib/hub/hub-view";
import { STALE_TIME_POLL } from "@/lib/query-constants";
import { liveBoard } from "@/lib/stats/live-view";
import logger from "@/lib/logger";
import { getGameActivity, setHubMonitoring } from "@/lib/tauri-commands";

/** One page that follows the game: ready to play, between matches, in a match. */
const Hub = () => {
  const { t } = useTranslation();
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
  const live = liveBoard(status, gameRunning, Date.now());
  const view = hubView(gameRunning, activity.data?.phase, live);
  const key = view.kind === "between" ? `between.${view.phase}` : view.kind;
  const [preparing, setPreparing] = useState(false);
  const prepare = (
    <div className='flex flex-col items-start gap-4'>
      <Button onClick={() => setPreparing(!preparing)} variant='outline'>
        {t(preparing ? "companion.manual.close" : "companion.manual.open")}
      </Button>
      {preparing && <CompanionManual />}
    </div>
  );

  return (
    <div className='w-full overflow-y-auto px-5 pb-6 [scrollbar-gutter:stable]'>
      <PageTitle
        className='mb-6'
        subtitle={t(`hub.views.${key}.subtitle`)}
        title={t(`hub.views.${key}.title`)}
      />
      <div className='flex flex-col gap-4'>
        {offersManualCompanion(view, live) && prepare}
        {view.kind === "ready" && (
          <>
            <HubLaunch />
            <WardrobeEntry />
            <HubFriends />
            <HubRecap />
            {statsEnabled && <HubRitual />}
          </>
        )}
        {view.kind === "between" && (
          <>
            <WardrobeEntry />
            <HubFriends />
            <HubRecap />
          </>
        )}
        {view.kind === "match" && <HubMatch />}
      </div>
    </div>
  );
};

export default Hub;
