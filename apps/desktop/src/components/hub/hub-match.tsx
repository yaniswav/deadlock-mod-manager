import { Button } from "@deadlock-mods/ui/components/button";
import { useCallback, useMemo } from "react";
import { useTranslation } from "react-i18next";
import { Link } from "react-router";
import { LiveBuildAdvice } from "@/components/stats/live-build-advice";
import { LivePanel } from "@/components/stats/live-parts";
import { LiveTopBar } from "@/components/stats/live-top-bar";
import { useHeroCatalog } from "@/hooks/use-player-stats";
import { resolveBoard } from "@/lib/stats/live-teams";
import type { LiveScoreboard } from "@/types/generated/LiveScoreboard";
import type { LiveScoreboardPlayer } from "@/types/generated/LiveScoreboardPlayer";

const MatchBoard = ({ board }: { board: LiveScoreboard }) => {
  const { t } = useTranslation();
  const { heroesById, heroByName } = useHeroCatalog();
  const heroFor = useCallback(
    (player: LiveScoreboardPlayer) =>
      (player.heroId === null ? undefined : heroesById.get(player.heroId)) ??
      (player.heroName === null ? undefined : heroByName(player.heroName)),
    [heroesById, heroByName],
  );
  const resolved = useMemo(
    () => resolveBoard(board, heroFor),
    [board, heroFor],
  );

  return (
    <div className='flex flex-col gap-4'>
      <LiveTopBar board={resolved} />
      <LivePanel
        description={t("hub.match.adviceDescription")}
        title={t("hub.match.advice")}>
        <div className='pt-3'>
          <LiveBuildAdvice board={board} />
        </div>
      </LivePanel>
    </div>
  );
};

/** The running match's top bar and item advice, or the way to get them. */
export const HubMatch = ({ board }: { board: LiveScoreboard | null }) => {
  const { t } = useTranslation();
  if (board) return <MatchBoard board={board} />;
  return (
    <LivePanel
      action={
        <Button asChild size='sm' variant='outline'>
          <Link to='/stats'>{t("hub.match.openLive")}</Link>
        </Button>
      }
      description={t("hub.match.noBoard")}
      title={t("hub.match.waiting")}>
      {null}
    </LivePanel>
  );
};
