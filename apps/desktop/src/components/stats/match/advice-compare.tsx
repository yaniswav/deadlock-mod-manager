import { Button } from "@deadlock-mods/ui/components/button";
import { Loader2, RefreshCw } from "@deadlock-mods/ui/icons";
import { formatDistanceToNow } from "date-fns";
import { useMemo } from "react";
import { useTranslation } from "react-i18next";
import { RecommendedBuildCard } from "@/components/builds/recommended-build-card";
import { CompanionRating } from "@/components/companion/companion-rating";
import { ItemTile } from "@/components/stats/match/item-tile";
import { useSmartBuild } from "@/hooks/use-smart-build";
import type { DeadlockItem } from "@/lib/deadlock-api";
import {
  enemyHeroIds,
  keyItemPurchases,
  matchRankRange,
} from "@/lib/smart-builds/match-advice";
import type {
  MatchMetadata,
  MatchMetadataPlayer,
  RankAsset,
} from "@/lib/stats/api";
import { formatClock } from "@/lib/stats/format";
import type { Purchase } from "@/lib/stats/match-analysis";
import { Delta } from "./timing-delta";

interface AdviceCompareProps {
  match: MatchMetadata["match_info"];
  me: MatchMetadataPlayer;
  bought: Purchase[];
  itemsById: Map<number, DeadlockItem>;
  rankAssets: RankAsset[];
}

/** Today's advice for this match's hero and enemies, next to what was bought. */
export const AdviceCompare = ({
  match,
  me,
  bought,
  itemsById,
  rankAssets,
}: AdviceCompareProps) => {
  const { t } = useTranslation();
  const enemyIds = useMemo(
    () => enemyHeroIds(match.players, me),
    [match.players, me],
  );
  const { range, fromMatch } = matchRankRange(match);
  const result = useSmartBuild({
    heroId: me.hero_id,
    enemyIds,
    rankRange: range,
  });

  const rows = keyItemPurchases(result.keyItems, bought).flatMap((row) => {
    const item = itemsById.get(row.itemId);
    return item ? [{ ...row, item }] : [];
  });
  const tierName = (tier: number) =>
    rankAssets.find((asset) => asset.tier === tier)?.name ?? String(tier);

  const retry = (
    <Button onClick={result.refetch} size='sm' variant='outline'>
      <RefreshCw aria-hidden className='h-3.5 w-3.5' />
      {t("smartBuilds.retry")}
    </Button>
  );
  const failed = (
    <div className='flex flex-col items-start gap-3'>
      <p className='text-sm' role='alert'>
        {t("smartBuilds.error")}
      </p>
      {retry}
    </div>
  );

  const body = () => {
    switch (result.status) {
      case "idle":
        return null;
      case "loading":
        return (
          <p
            className='flex items-center gap-2 text-muted-foreground text-sm'
            role='status'>
            <Loader2 aria-hidden className='h-4 w-4 animate-spin' />
            {t("smartBuilds.loading")}
          </p>
        );
      case "error":
        return failed;
      case "ready":
        return (
          <>
            {result.isStale && result.fetchedAt !== null && (
              <p className='text-muted-foreground text-xs'>
                {t("stats.offlineData", {
                  ago: formatDistanceToNow(result.fetchedAt, {
                    addSuffix: true,
                  }),
                })}
              </p>
            )}
            {rows.length === 0 ? (
              <p className='text-muted-foreground text-sm'>
                {t("smartBuilds.items.none")}
              </p>
            ) : (
              <div className='flex flex-col'>
                {rows.map(({ item, boughtAt, soldAt }) => (
                  <div
                    className='flex items-center gap-4 border-border/50 border-t py-2.5 first:border-t-0'
                    key={item.id}>
                    <span className='flex w-40 min-w-0 items-center gap-2'>
                      <ItemTile className='h-5 w-5 rounded' item={item} />
                      <span className='truncate font-medium text-[12.5px]'>
                        {item.name}
                      </span>
                    </span>
                    <span className='flex flex-1 items-baseline gap-2.5'>
                      {boughtAt !== null && (
                        <span className='font-mono font-semibold text-sm'>
                          {formatClock(boughtAt)}
                        </span>
                      )}
                      {soldAt !== null && (
                        <span className='font-mono text-[11px] text-muted-foreground/70'>
                          {t("stats.match.advice.sold", {
                            time: formatClock(soldAt),
                          })}
                        </span>
                      )}
                    </span>
                    <Delta
                      good={boughtAt !== null}
                      text={t(
                        boughtAt === null
                          ? "stats.match.advice.notBought"
                          : "stats.match.advice.bought",
                      )}
                    />
                  </div>
                ))}
              </div>
            )}
            {result.pick ? (
              <RecommendedBuildCard
                authorName={result.authorName}
                key={result.pick.build.hero_build.hero_build_id}
                keyCount={result.keyItems.length}
                pick={result.pick}
              />
            ) : result.hasReservoir ? (
              failed
            ) : (
              <p className='text-muted-foreground text-sm'>
                {t("stats.match.advice.noBuild")}
              </p>
            )}
          </>
        );
    }
  };

  return (
    <div className='flex flex-col gap-4'>
      <CompanionRating matchId={String(match.match_id)} />
      {body()}
      <p className='border-border/60 border-t pt-3 text-muted-foreground text-xs leading-relaxed'>
        {t("stats.match.advice.basis", {
          from: tierName(range.minTier),
          to: tierName(range.maxTier),
          source: t(
            fromMatch
              ? "stats.match.advice.matchRank"
              : "stats.match.advice.defaultRank",
          ),
        })}
      </p>
    </div>
  );
};
