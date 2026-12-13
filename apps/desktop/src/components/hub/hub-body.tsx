import { Button } from "@deadlock-mods/ui/components/button";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { CompanionManual } from "@/components/companion/companion-manual";
import { HubFriends } from "@/components/hub/hub-friends";
import { HubLaunch } from "@/components/hub/hub-launch";
import { HubMatch } from "@/components/hub/hub-match";
import { HubRecap } from "@/components/hub/hub-recap";
import { HubRitual } from "@/components/hub/hub-ritual";
import { HubSquad } from "@/components/hub/hub-squad";
import { MapTimersCard } from "@/components/hub/map-timers-card";
import PageTitle from "@/components/shared/page-title";
import { WardrobeEntry } from "@/components/wardrobe/wardrobe-entry";
import {
  type HubPhase,
  hubView,
  offersManualCompanion,
} from "@/lib/hub/hub-view";
import type { LiveBoard } from "@/lib/stats/live-view";

interface HubBodyProps {
  gameRunning: boolean;
  phase: HubPhase | undefined;
  live: LiveBoard;
  statsEnabled: boolean;
}

/** The Hub's view for where the player is, from the game or from a dev fixture. */
export const HubBody = ({
  gameRunning,
  phase,
  live,
  statsEnabled,
}: HubBodyProps) => {
  const { t } = useTranslation();
  const view = hubView(gameRunning, phase, live);
  const key = view.kind === "between" ? `between.${view.phase}` : view.kind;
  const [preparing, setPreparing] = useState(false);

  return (
    <div className='w-full overflow-y-auto px-5 pb-6 [scrollbar-gutter:stable]'>
      <PageTitle
        className='mb-6'
        subtitle={t(`hub.views.${key}.subtitle`)}
        title={t(`hub.views.${key}.title`)}
      />
      <div className='flex flex-col gap-4'>
        {offersManualCompanion(view, live) && (
          <div className='flex flex-col items-start gap-4'>
            <Button onClick={() => setPreparing(!preparing)} variant='outline'>
              {t(
                preparing ? "companion.manual.close" : "companion.manual.open",
              )}
            </Button>
            {preparing && <CompanionManual />}
          </div>
        )}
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
        {view.kind === "match" && live.board?.clockSeconds != null && (
          <MapTimersCard clock={live.board.clockSeconds} />
        )}
        <HubSquad />
      </div>
    </div>
  );
};
