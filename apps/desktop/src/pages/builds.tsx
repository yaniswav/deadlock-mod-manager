import { useTranslation } from "react-i18next";
import { BuildResult } from "@/components/builds/build-result";
import { LivePrefillBanner } from "@/components/builds/live-prefill-banner";
import PageTitle from "@/components/shared/page-title";
import { HeroPicker } from "@/components/stats/party/hero-picker";
import { RankRangePicker } from "@/components/stats/party/rank-range-picker";
import { useLiveBoard } from "@/hooks/use-live-match";
import { useHeroCatalog, useRankAssets } from "@/hooks/use-player-stats";
import { useSmartBuild } from "@/hooks/use-smart-build";
import { useBuildsPage } from "@/lib/smart-builds/builds-page";
import { applyPrefill, livePrefill } from "@/lib/smart-builds/live-prefill";
import { MAX_PARTY_SIZE } from "@/lib/stats/party";

const Builds = () => {
  const { t } = useTranslation();
  const { heroesById, heroByName } = useHeroCatalog();
  const rankAssets = useRankAssets();
  const heroId = useBuildsPage((state) => state.heroId);
  const enemyIds = useBuildsPage((state) => state.enemyIds);
  const rankRange = useBuildsPage((state) => state.rankRange);
  const toggleHero = useBuildsPage((state) => state.toggleHero);
  const toggleEnemy = useBuildsPage((state) => state.toggleEnemy);
  const setRankRange = useBuildsPage((state) => state.setRankRange);
  const fill = useBuildsPage((state) => state.fill);
  const result = useSmartBuild({ heroId, enemyIds, rankRange });
  const prefill = livePrefill(useLiveBoard(), heroesById, heroByName);
  const filled = prefill && applyPrefill({ heroId, enemyIds }, prefill);

  return (
    <div className='w-full overflow-y-auto px-5 pb-6 [scrollbar-gutter:stable]'>
      <div className='mb-6 flex flex-wrap items-end justify-between gap-3'>
        <PageTitle
          subtitle={t("smartBuilds.subtitle")}
          title={t("smartBuilds.title")}
        />
        <RankRangePicker
          onChange={setRankRange}
          range={rankRange}
          rankAssets={rankAssets.data?.data ?? []}
        />
      </div>
      {prefill && filled && (
        <LivePrefillBanner
          enemyCount={prefill.enemyIds.length}
          onFill={() => fill(filled)}
        />
      )}
      <div className='grid items-start gap-4 xl:grid-cols-[minmax(0,380px)_1fr]'>
        <div className='flex flex-col gap-4'>
          <HeroPicker
            heroesById={heroesById}
            hint={t("smartBuilds.yourHeroHint")}
            max={1}
            onToggle={toggleHero}
            selected={heroId === null ? [] : [heroId]}
            title={t("smartBuilds.yourHero")}
          />
          <HeroPicker
            heroesById={heroesById}
            hint={t("smartBuilds.enemiesHint", { max: MAX_PARTY_SIZE })}
            disabledIds={heroId === null ? [] : [heroId]}
            max={MAX_PARTY_SIZE}
            onToggle={toggleEnemy}
            selected={enemyIds}
            title={t("smartBuilds.enemies")}
          />
        </div>
        <BuildResult
          canWidenRange
          heroName={heroId === null ? "" : (heroesById.get(heroId)?.name ?? "")}
          rankRange={rankRange}
          result={result}
        />
      </div>
    </div>
  );
};

export default Builds;
