import { useEffect } from "react";
import { BuildResult } from "@/components/builds/build-result";
import { CounterBuildCard } from "@/components/companion/counter-build-card";
import { NextBuyCard } from "@/components/companion/next-buy-card";
import { NextBuyDetail } from "@/components/companion/next-buy-detail";
import { useHeroCatalog, useItemCatalog } from "@/hooks/use-player-stats";
import { type SmartBuildResult, useSmartBuild } from "@/hooks/use-smart-build";
import {
  type DevExtra,
  useDevExtrasList,
  withDevBuild,
} from "@/lib/dev/dev-extras";
import { useBuildsPage } from "@/lib/smart-builds/builds-page";
import { topThreats, useLiveBuild } from "@/lib/smart-builds/live-build";
import {
  currentCategory,
  nextBuy,
  upcomingBuys,
} from "@/lib/smart-builds/next-buy";
import { purchaseOrder } from "@/lib/smart-builds/purchase-order";
import type { LiveScoreboardPlayer } from "@/types/generated/LiveScoreboardPlayer";

const DETAIL_ITEMS = 3;
const OTHER_BUILDS = 2;
const NO_EXTRAS: readonly DevExtra[] = [];

// Constant per build, so release builds never call the dev scenario code.
const useExtras = import.meta.env.DEV ? useDevExtrasList : () => NO_EXTRAS;
const applyDevBuild = import.meta.env.DEV
  ? withDevBuild
  : (result: SmartBuildResult) => result;

interface CompanionCardsProps {
  heroId: number;
  /** Must keep its identity between renders while the ids stay the same. */
  enemyIds: number[];
  /** Resets the chosen build and the ticked items when it changes. */
  matchKey: string;
  /** Stops the build from following the rank once the match is under way. */
  freeze: boolean;
  /** The enemies as the board shows them, while the local player is dead. */
  deadAgainst: LiveScoreboardPlayer[] | null;
}

/** The counter-build and next buy for one hero against a set of enemies. */
export const CompanionCards = ({
  heroId,
  enemyIds,
  matchKey,
  freeze,
  deadAgainst,
}: CompanionCardsProps) => {
  const { heroesById } = useHeroCatalog();
  const { itemsById } = useItemCatalog();
  const rankRange = useBuildsPage((state) => state.rankRange);
  const result = applyDevBuild(
    useSmartBuild({ heroId, enemyIds, rankRange }),
    useExtras(),
  );
  const { buildId, owned, sync, choose, toggleOwned } = useLiveBuild();
  const pickedId = result.pick?.build.hero_build.hero_build_id ?? null;
  useEffect(() => {
    if (pickedId !== null) sync(matchKey, pickedId, freeze);
  }, [matchKey, pickedId, freeze, sync]);

  if (result.status === "idle") return null;
  const chosen =
    result.ranked.find(
      (candidate) => candidate.build.hero_build.hero_build_id === buildId,
    ) ?? result.pick;
  if (result.status !== "ready" || !chosen) {
    return (
      <BuildResult
        canWidenRange={false}
        heroName={heroesById.get(heroId)?.name ?? ""}
        rankRange={rankRange}
        result={result}
      />
    );
  }

  const plan = purchaseOrder(chosen.build, result.keyItems);
  const ownedSet = new Set(owned);
  const heroNameOf = (id: number) => heroesById.get(id)?.name ?? String(id);

  return (
    <>
      <CounterBuildCard
        heroName={heroNameOf}
        itemsById={itemsById}
        keyItems={result.keyItems}
        onChoose={choose}
        others={result.ranked
          .filter((candidate) => candidate !== chosen)
          .slice(0, OTHER_BUILDS)}
        pick={chosen}
      />
      <NextBuyCard
        category={currentCategory(plan, ownedSet, itemsById)}
        itemsById={itemsById}
        next={nextBuy(plan, ownedSet, null, itemsById, chosen.missing)}
        onBought={toggleOwned}
        owned={owned}
      />
      {deadAgainst && (
        <NextBuyDetail
          enemyName={heroNameOf}
          heroName={(player) =>
            (player.heroId === null
              ? undefined
              : heroesById.get(player.heroId)?.name) ??
            player.heroName ??
            ""
          }
          itemsById={itemsById}
          keyItems={result.keyItems}
          threats={topThreats(deadAgainst)}
          upcoming={upcomingBuys(plan, ownedSet, itemsById, DETAIL_ITEMS)}
        />
      )}
    </>
  );
};
