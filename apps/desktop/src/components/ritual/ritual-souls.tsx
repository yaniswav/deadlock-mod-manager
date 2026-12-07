import { useTranslation } from "react-i18next";
import { HeroAvatar } from "@/components/stats/hero-avatar";
import type { DeadlockHero } from "@/lib/deadlock-api";
import type { RitualMatches } from "@/lib/ritual/ritual";
import { formatCompact } from "@/lib/stats/format";
import { RitualFigure } from "./ritual-figure";

const SHOWN_HEROES = 6;

/** Every soul of the period, and which heroes gathered them. */
export const RitualSouls = ({
  ritual,
  heroesById,
}: {
  ritual: RitualMatches;
  heroesById: Map<number, DeadlockHero>;
}) => {
  const { t } = useTranslation();
  const top = ritual.heroes[0]?.souls ?? 1;

  return (
    <div className='flex flex-col gap-6'>
      <div className='flex flex-wrap gap-x-12 gap-y-5'>
        <RitualFigure
          label={t("ritual.souls.total")}
          value={formatCompact(ritual.souls, 1)}
        />
        <RitualFigure
          label={t("ritual.souls.matches")}
          value={String(ritual.matches)}
        />
        <RitualFigure
          label={t("ritual.souls.hours")}
          value={String(Math.round(ritual.seconds / 3600))}
        />
      </div>
      <ol className='flex max-w-2xl flex-col gap-2.5'>
        {ritual.heroes.slice(0, SHOWN_HEROES).map((hero) => {
          const known = heroesById.get(hero.heroId);
          return (
            <li className='flex items-center gap-3' key={hero.heroId}>
              <HeroAvatar
                className='h-8 w-8 rounded-md'
                hero={known}
                heroId={hero.heroId}
              />
              <div className='flex min-w-0 flex-1 flex-col gap-1'>
                <div className='flex items-baseline justify-between gap-3 text-sm'>
                  <span className='truncate font-medium'>{known?.name}</span>
                  <span className='shrink-0 font-mono text-muted-foreground text-xs tabular-nums'>
                    {t("ritual.souls.heroLine", {
                      souls: formatCompact(hero.souls, 1),
                      count: hero.matches,
                      wins: hero.wins,
                    })}
                  </span>
                </div>
                <span className='h-1.5 overflow-hidden rounded-full bg-muted'>
                  <span
                    className='block h-full rounded-full bg-gradient-to-r from-primary/60 to-primary'
                    style={{ width: `${(hero.souls / top) * 100}%` }}
                  />
                </span>
              </div>
            </li>
          );
        })}
      </ol>
    </div>
  );
};
