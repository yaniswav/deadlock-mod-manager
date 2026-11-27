import { DeadlockHeroes, MAX_MAIN_HEROES } from "@deadlock-mods/shared";
import { Button } from "@deadlock-mods/ui/components/button";
import { useMemo } from "react";
import { useTranslation } from "react-i18next";
import { HeroIcon } from "@/components/heroes/hero-icon";
import Section from "@/components/settings/section";
import { useIsHeroAvailable } from "@/hooks/use-player-stats";
import { usePersistedStore } from "@/lib/store";
import { cn } from "@/lib/utils";

export const AdvancedMainHeroes = () => {
  const { t } = useTranslation();
  const mainHeroes = usePersistedStore((state) => state.mainHeroes);
  const toggleMainHero = usePersistedStore((state) => state.toggleMainHero);
  const setMainHeroes = usePersistedStore((state) => state.setMainHeroes);
  const isHeroAvailable = useIsHeroAvailable();
  const picked = new Set(mainHeroes);
  const full = mainHeroes.length >= MAX_MAIN_HEROES;
  // A picked hero stays listed even when the catalog hides it, so it can be unpicked.
  const heroes = useMemo(
    () =>
      [
        ...new Set([
          ...Object.values(DeadlockHeroes).filter(isHeroAvailable),
          ...mainHeroes,
        ]),
      ].sort((a, b) => a.localeCompare(b)),
    [isHeroAvailable, mainHeroes],
  );

  return (
    <Section
      action={
        <Button
          disabled={mainHeroes.length === 0}
          onClick={() => setMainHeroes([])}
          size='sm'
          variant='outline'>
          {t("squads.advanced.mainHeroesClear")}
        </Button>
      }
      description={t("squads.advanced.mainHeroesDescription")}
      innerClassName='flex flex-col gap-3'
      title={t("squads.advanced.mainHeroes")}>
      <p aria-live='polite' className='text-muted-foreground text-sm'>
        {t("squads.advanced.mainHeroesPicked", {
          picked: mainHeroes.length,
          max: MAX_MAIN_HEROES,
        })}
      </p>
      <div
        aria-label={t("squads.advanced.mainHeroes")}
        className='grid grid-cols-[repeat(auto-fill,minmax(5rem,1fr))] gap-1.5'
        role='group'>
        {heroes.map((hero) => {
          const selected = picked.has(hero);
          return (
            <button
              aria-pressed={selected}
              className={cn(
                "flex flex-col items-center gap-1 rounded-md border p-1.5 text-xs transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-50",
                selected
                  ? "border-primary bg-primary/15 text-foreground"
                  : "border-border/50 text-muted-foreground hover:border-primary/60 hover:text-foreground",
              )}
              disabled={!selected && full}
              key={hero}
              onClick={() => toggleMainHero(hero)}
              type='button'>
              <HeroIcon className='h-12 w-10' hero={hero} variant='card' />
              <span className='w-full truncate text-center'>{hero}</span>
            </button>
          );
        })}
      </div>
    </Section>
  );
};
