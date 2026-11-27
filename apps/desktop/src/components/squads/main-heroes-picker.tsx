import { DeadlockHeroes, MAX_MAIN_HEROES } from "@deadlock-mods/shared";
import { Button } from "@deadlock-mods/ui/components/button";
import { useMutation } from "@tanstack/react-query";
import { useMemo } from "react";
import { useTranslation } from "react-i18next";
import { HeroIcon } from "@/components/heroes/hero-icon";
import { useIsHeroAvailable } from "@/hooks/use-player-stats";
import { addMainHeroes, toggleMainHero } from "@/lib/squads/main-heroes";
import { useSuggestedMainHeroes } from "@/lib/squads/use-suggested-main-heroes";
import { cn } from "@/lib/utils";

type MainHeroesPickerProps = {
  value: readonly string[];
  onChange: (heroes: readonly string[]) => void;
  /** Whose match history the suggestion reads; null falls back to the local Steam account. */
  steamId: string | null;
  /** Caps the grid's height, for dialogs. */
  scrollable?: boolean;
};

export const MainHeroesPicker = ({
  value,
  onChange,
  steamId,
  scrollable = false,
}: MainHeroesPickerProps) => {
  const { t } = useTranslation();
  const isHeroAvailable = useIsHeroAvailable();
  const suggestion = useSuggestedMainHeroes(steamId);
  const suggest = useMutation({
    mutationFn: suggestion.suggest,
    onSuccess: (heroes) => {
      if (heroes.length > 0) onChange(addMainHeroes(value, heroes));
    },
  });
  const picked = new Set(value);
  const full = value.length >= MAX_MAIN_HEROES;
  // A picked hero stays listed even when the catalog hides it, so it can be unpicked.
  const heroes = useMemo(
    () =>
      [
        ...new Set([
          ...Object.values(DeadlockHeroes).filter(isHeroAvailable),
          ...value,
        ]),
      ].sort((a, b) => a.localeCompare(b)),
    [isHeroAvailable, value],
  );

  return (
    <div className='flex flex-col gap-3'>
      <div className='flex flex-wrap items-center justify-between gap-2'>
        <p aria-live='polite' className='text-muted-foreground text-sm'>
          {t("squads.advanced.mainHeroesPicked", {
            picked: value.length,
            max: MAX_MAIN_HEROES,
          })}
        </p>
        <div className='flex flex-wrap gap-2'>
          <Button
            disabled={suggest.isPending}
            onClick={() => suggest.mutate()}
            size='sm'
            variant='outline'>
            {suggest.isPending
              ? t("squads.advanced.mainHeroesSuggesting")
              : t("squads.advanced.mainHeroesSuggest")}
          </Button>
          <Button
            disabled={value.length === 0}
            onClick={() => onChange([])}
            size='sm'
            variant='outline'>
            {t("squads.advanced.mainHeroesClear")}
          </Button>
        </div>
      </div>
      {suggest.data?.length === 0 && (
        <p className='text-muted-foreground text-sm' role='status'>
          {t("squads.advanced.mainHeroesNoHistory")}
        </p>
      )}
      <div className={cn(scrollable && "max-h-72 overflow-y-auto pr-1")}>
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
                onClick={() => onChange(toggleMainHero(value, hero))}
                type='button'>
                <HeroIcon className='h-12 w-10' hero={hero} variant='card' />
                <span className='w-full truncate text-center'>{hero}</span>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
};
