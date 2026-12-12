import { useTranslation } from "react-i18next";
import { CompanionCards } from "@/components/companion/companion-cards";
import { HeroPicker } from "@/components/stats/party/hero-picker";
import { useHeroCatalog } from "@/hooks/use-player-stats";
import { useBuildsPage } from "@/lib/smart-builds/builds-page";
import { manualMatchKey } from "@/lib/smart-builds/live-build";
import { MAX_PARTY_SIZE } from "@/lib/stats/party";

/** The companion cards without the HUD mod: the player picks the heroes and ticks what they buy. */
export const CompanionManual = () => {
  const { t } = useTranslation();
  const { heroesById } = useHeroCatalog();
  const heroId = useBuildsPage((state) => state.heroId);
  const enemyIds = useBuildsPage((state) => state.enemyIds);
  const toggleHero = useBuildsPage((state) => state.toggleHero);
  const toggleEnemy = useBuildsPage((state) => state.toggleEnemy);

  return (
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
          disabledIds={heroId === null ? [] : [heroId]}
          heroesById={heroesById}
          hint={t("smartBuilds.enemiesHint", { max: MAX_PARTY_SIZE })}
          max={MAX_PARTY_SIZE}
          onToggle={toggleEnemy}
          selected={enemyIds}
          title={t("smartBuilds.enemies")}
        />
      </div>
      {heroId !== null && enemyIds.length > 0 && (
        <div className='flex flex-col gap-4'>
          <CompanionCards
            deadAgainst={null}
            enemyIds={enemyIds}
            freeze={false}
            heroId={heroId}
            matchKey={manualMatchKey(heroId, enemyIds)}
          />
        </div>
      )}
    </div>
  );
};
