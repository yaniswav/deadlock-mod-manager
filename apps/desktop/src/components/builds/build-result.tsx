import { Button } from "@deadlock-mods/ui/components/button";
import { Card } from "@deadlock-mods/ui/components/card";
import { Loader2, RefreshCw } from "@deadlock-mods/ui/icons";
import { formatDistanceToNow } from "date-fns";
import { useTranslation } from "react-i18next";
import { KeyItemRow } from "@/components/builds/key-item-row";
import { RecommendedBuildCard } from "@/components/builds/recommended-build-card";
import { useItemCatalog } from "@/hooks/use-player-stats";
import type { SmartBuildResult } from "@/hooks/use-smart-build";
import type { RankRange } from "@/lib/stats/party";

interface BuildResultProps {
  result: SmartBuildResult;
  heroName: string;
  rankRange: RankRange;
}

export const BuildResult = ({
  result,
  heroName,
  rankRange,
}: BuildResultProps) => {
  const { t } = useTranslation();
  const { itemsById } = useItemCatalog();

  const retry = (
    <Button onClick={result.refetch} size='sm' variant='outline'>
      <RefreshCw aria-hidden className='h-3.5 w-3.5' />
      {t("smartBuilds.retry")}
    </Button>
  );

  const body = () => {
    switch (result.status) {
      case "idle":
        return (
          <p className='text-muted-foreground text-sm'>
            {t("smartBuilds.idle")}
          </p>
        );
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
        return (
          <div className='flex flex-col items-start gap-3'>
            <p className='text-sm' role='alert'>
              {t("smartBuilds.error")}
            </p>
            {retry}
          </div>
        );
      case "ready":
        return (
          <>
            {result.fetchedAt !== null && (
              <p className='text-muted-foreground text-xs'>
                {t(
                  result.isStale ? "smartBuilds.stale" : "smartBuilds.updated",
                  {
                    ago: formatDistanceToNow(result.fetchedAt, {
                      addSuffix: true,
                    }),
                  },
                )}
              </p>
            )}
            {result.hasReservoir && result.pick === null ? (
              <div className='flex flex-col items-start gap-3'>
                <p className='text-sm' role='alert'>
                  {t("smartBuilds.error")}
                </p>
                {retry}
              </div>
            ) : (
              <RecommendedBuildCard
                allRanks={rankRange === null}
                authorName={result.authorName}
                key={result.pick?.build.hero_build.hero_build_id}
                keyCount={result.keyItems.length}
                pick={result.pick}
              />
            )}
            <section className='flex flex-col gap-3'>
              <h2 className='font-semibold text-sm'>
                {t("smartBuilds.items.heading")}
              </h2>
              {result.keyItems.length === 0 ? (
                <p className='text-muted-foreground text-sm'>
                  {t("smartBuilds.items.none")}
                </p>
              ) : (
                <ul className='flex flex-col gap-3'>
                  {result.keyItems.flatMap((keyItem) => {
                    const item = itemsById.get(keyItem.itemId);
                    return item
                      ? [
                          <KeyItemRow
                            inBuild={
                              result.pick
                                ? !result.pick.missing.includes(keyItem.itemId)
                                : null
                            }
                            item={item}
                            key={keyItem.itemId}
                            keyItem={keyItem}
                            traits={result.traitsById.get(keyItem.itemId) ?? []}
                          />,
                        ]
                      : [];
                  })}
                </ul>
              )}
            </section>
            <p className='border-border/60 border-t pt-3 text-muted-foreground text-xs leading-relaxed'>
              {t(
                rankRange === null
                  ? "smartBuilds.disclaimerAllRanks"
                  : "smartBuilds.disclaimer",
                { hero: heroName },
              )}
            </p>
          </>
        );
    }
  };

  return (
    <Card className='stats-surface flex flex-col gap-4 p-5 shadow-none'>
      {body()}
    </Card>
  );
};
