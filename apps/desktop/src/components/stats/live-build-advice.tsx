import { useMemo } from "react";
import { useTranslation } from "react-i18next";
import { BuildResult } from "@/components/builds/build-result";
import { useHeroCatalog } from "@/hooks/use-player-stats";
import { useSmartBuild } from "@/hooks/use-smart-build";
import { useBuildsPage } from "@/lib/smart-builds/builds-page";
import {
  boardPrefill,
  unrecognisedEnemies,
} from "@/lib/smart-builds/live-prefill";
import type { LiveScoreboard } from "@/types/generated/LiveScoreboard";

/** The Builds page's advice, at its rank range, for the local hero against the enemies on the board. */
export const LiveBuildAdvice = ({ board }: { board: LiveScoreboard }) => {
  const { t } = useTranslation();
  const { heroesById, heroByName } = useHeroCatalog();
  const rankRange = useBuildsPage((state) => state.rankRange);
  const prefill = boardPrefill(board, heroesById, heroByName);
  const heroId = prefill?.heroId ?? null;
  // A new array every poll; the joined ids keep the key item and build memos stable.
  const enemyKey = prefill?.enemyIds.join(",") ?? "";
  const enemyIds = useMemo(
    () => (enemyKey ? enemyKey.split(",").map(Number) : []),
    [enemyKey],
  );
  const result = useSmartBuild({
    heroId,
    enemyIds,
    rankRange,
  });
  if (heroId === null || result.status === "idle") return null;
  const unrecognised = unrecognisedEnemies(board, heroesById, heroByName);

  return (
    <div className='flex flex-col gap-2'>
      {unrecognised > 0 && (
        <p className='text-muted-foreground text-xs'>
          {t("smartBuilds.live.unrecognised", { count: unrecognised })}
        </p>
      )}
      <BuildResult
        canWidenRange={false}
        heroName={heroesById.get(heroId)?.name ?? ""}
        rankRange={rankRange}
        result={result}
      />
    </div>
  );
};
