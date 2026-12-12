import { useEffect, useMemo } from "react";
import { useTranslation } from "react-i18next";
import { BuildResult } from "@/components/builds/build-result";
import { CounterBuildCard } from "@/components/companion/counter-build-card";
import { NextBuyCard } from "@/components/companion/next-buy-card";
import { NextBuyDetail } from "@/components/companion/next-buy-detail";
import { useHeroCatalog, useItemCatalog } from "@/hooks/use-player-stats";
import { useSmartBuild } from "@/hooks/use-smart-build";
import { useBuildsPage } from "@/lib/smart-builds/builds-page";
import {
  shouldFreeze,
  topThreats,
  useLiveBuild,
} from "@/lib/smart-builds/live-build";
import {
  boardPrefill,
  boardSides,
  unrecognisedEnemies,
} from "@/lib/smart-builds/live-prefill";
import { nextBuy, upcomingBuys } from "@/lib/smart-builds/next-buy";
import { purchaseOrder } from "@/lib/smart-builds/purchase-order";
import { usePersistedStore } from "@/lib/store";
import type { LiveScoreboard } from "@/types/generated/LiveScoreboard";

const CATEGORY_SHOWN = 5;
const DETAIL_ITEMS = 3;
const OTHER_BUILDS = 2;

interface CompanionLiveProps {
  board: LiveScoreboard;
  /** `null` while scouting, before the match has an id. */
  matchId: string | null;
}

/** The counter-build and next buy for the local hero against the enemies on the board. */
export const CompanionLive = ({ board, matchId }: CompanionLiveProps) => {
  const { t } = useTranslation();
  const enabled = usePersistedStore((state) => state.companionLiveCards);
  const { heroesById, heroByName } = useHeroCatalog();
  const { itemsById } = useItemCatalog();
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
    heroId: enabled ? heroId : null,
    enemyIds,
    rankRange,
  });
  const { buildId, owned, sync, choose, toggleOwned } = useLiveBuild();
  const pickedId = result.pick?.build.hero_build.hero_build_id ?? null;
  const freeze = shouldFreeze(enemyIds, board.clockSeconds);
  const matchKey = matchId ?? "scouting";
  useEffect(() => {
    if (pickedId !== null) sync(matchKey, pickedId, freeze);
  }, [matchKey, pickedId, freeze, sync]);

  if (!enabled || heroId === null || result.status === "idle") return null;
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
  const sides = boardSides(board);
  const unrecognised = unrecognisedEnemies(board, heroesById, heroByName);
  const lastOwned = owned.at(-1);
  const heroNameOf = (id: number) => heroesById.get(id)?.name ?? String(id);

  return (
    <div className='flex flex-col gap-4'>
      {unrecognised > 0 && (
        <p className='text-muted-foreground text-xs'>
          {t("smartBuilds.live.unrecognized", { count: unrecognised })}
        </p>
      )}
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
        category={
          plan.kind === "category"
            ? {
                name: plan.name,
                itemIds: upcomingBuys(
                  plan,
                  ownedSet,
                  itemsById,
                  CATEGORY_SHOWN,
                ),
              }
            : null
        }
        itemsById={itemsById}
        next={nextBuy(plan, ownedSet, null, itemsById, chosen.missing)}
        onBought={toggleOwned}
        onUndo={lastOwned === undefined ? null : () => toggleOwned(lastOwned)}
      />
      {sides?.local.isDead && (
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
          threats={topThreats(sides.enemies)}
          upcoming={upcomingBuys(plan, ownedSet, itemsById, DETAIL_ITEMS)}
        />
      )}
    </div>
  );
};
