import { useMemo } from "react";
import { BuildResult } from "@/components/builds/build-result";
import { useHeroCatalog } from "@/hooks/use-player-stats";
import { useSmartBuild } from "@/hooks/use-smart-build";
import { boardPrefill } from "@/lib/smart-builds/live-prefill";
import { DEFAULT_RANK_RANGE } from "@/lib/smart-builds/match-advice";
import type { LiveScoreboard } from "@/types/generated/LiveScoreboard";

/** The Builds page's advice for the local hero against the enemies on the board. */
export const LiveBuildAdvice = ({ board }: { board: LiveScoreboard }) => {
  const { heroesById, heroByName } = useHeroCatalog();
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
    rankRange: DEFAULT_RANK_RANGE,
  });
  if (heroId === null || result.status === "idle") return null;

  return (
    <BuildResult
      heroName={heroesById.get(heroId)?.name ?? ""}
      rankRange={DEFAULT_RANK_RANGE}
      result={result}
    />
  );
};
