import { useEffect, useMemo } from "react";
import { useTranslation } from "react-i18next";
import { CompanionCards } from "@/components/companion/companion-cards";
import { useHeroCatalog } from "@/hooks/use-player-stats";
import { shouldFreeze } from "@/lib/smart-builds/live-build";
import {
  boardPrefill,
  boardSides,
  unrecognisedEnemies,
} from "@/lib/smart-builds/live-prefill";
import { usePersistedStore } from "@/lib/store";
import type { LiveScoreboard } from "@/types/generated/LiveScoreboard";

interface CompanionLiveProps {
  board: LiveScoreboard;
  /** `null` while scouting, before the match has an id. */
  matchId: string | null;
}

/** The companion cards for the local hero against the enemies on the board. */
export const CompanionLive = ({ board, matchId }: CompanionLiveProps) => {
  const { t } = useTranslation();
  const enabled = usePersistedStore((state) => state.companionLiveCards);
  const { heroesById, heroByName } = useHeroCatalog();
  const prefill = boardPrefill(board, heroesById, heroByName);
  // A new array every poll; the joined ids keep the key item and build memos stable.
  const enemyKey = prefill?.enemyIds.join(",") ?? "";
  const enemyIds = useMemo(
    () => (enemyKey ? enemyKey.split(",").map(Number) : []),
    [enemyKey],
  );
  const heroId = prefill?.heroId ?? null;
  const shown = enabled && heroId !== null;
  const noteMatch = usePersistedStore((state) => state.noteCompanionMatch);
  useEffect(() => {
    if (shown && matchId) noteMatch(matchId);
  }, [shown, matchId, noteMatch]);
  if (!enabled || heroId === null) return null;
  const sides = boardSides(board);
  const unrecognised = unrecognisedEnemies(board, heroesById, heroByName);

  return (
    <div className='flex flex-col gap-4'>
      {unrecognised > 0 && (
        <p className='text-muted-foreground text-xs'>
          {t("smartBuilds.live.unrecognized", { count: unrecognised })}
        </p>
      )}
      <CompanionCards
        deadAgainst={sides?.local.isDead ? sides.enemies : null}
        enemyIds={enemyIds}
        freeze={shouldFreeze(enemyIds, board.clockSeconds)}
        heroId={heroId}
        matchKey={matchId ?? "scouting"}
      />
    </div>
  );
};
