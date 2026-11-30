import { Card } from "@deadlock-mods/ui/components/card";
import { SearchInput } from "@deadlock-mods/ui/components/search-input";
import { Check, X } from "@deadlock-mods/ui/icons";
import { useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { HeroAvatar } from "@/components/stats/hero-avatar";
import type { DeadlockHero } from "@/lib/deadlock-api";
import { cn } from "@/lib/utils";

// Portraits are cut out on transparency; dark heroes vanish on the dark card.
const PORTRAIT_BACKDROP =
  "bg-gradient-to-b from-foreground/35 to-foreground/10";

interface HeroPickerProps {
  heroesById: Map<number, DeadlockHero>;
  selected: number[];
  /** Shown but not clickable, such as the player's own hero among the enemies. */
  disabledIds?: number[];
  onToggle: (heroId: number) => void;
  /** With 1, other heroes stay clickable so the parent can swap the pick. */
  max: number;
  title: string;
  hint: string;
}

/** The whole roster as portraits; a click adds or removes a hero. */
export const HeroPicker = ({
  heroesById,
  selected,
  disabledIds = [],
  onToggle,
  max,
  title,
  hint,
}: HeroPickerProps) => {
  const { t } = useTranslation();
  const [query, setQuery] = useState("");
  const heroes = useMemo(
    () => [...heroesById.values()].sort((a, b) => a.name.localeCompare(b.name)),
    [heroesById],
  );
  const needle = query.trim().toLowerCase();
  const shown = needle
    ? heroes.filter((hero) => hero.name.toLowerCase().includes(needle))
    : heroes;
  const isFull = selected.length >= max;

  return (
    <Card
      className='stats-surface flex flex-col gap-3.5 p-5 shadow-none'
      data-hero-picker>
      <div className='flex h-6 items-center gap-3'>
        <h2 className='mr-auto truncate font-semibold text-[15px]'>{title}</h2>
        <span className='flex shrink-0 gap-1'>
          {selected.map((heroId) => {
            const name = heroesById.get(heroId)?.name ?? `#${heroId}`;
            return (
              <button
                aria-label={t("stats.party.remove", { hero: name })}
                className='group relative rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring'
                key={heroId}
                onClick={(event) => {
                  const chip = event.currentTarget;
                  // The pressed chip unmounts; keep keyboard focus in the picker.
                  const next =
                    chip.nextElementSibling ??
                    chip.previousElementSibling ??
                    chip.closest("[data-hero-picker]")?.querySelector("input");
                  onToggle(heroId);
                  if (next instanceof HTMLElement) next.focus();
                }}
                title={t("stats.party.remove", { hero: name })}
                type='button'>
                <HeroAvatar
                  className={cn("h-6 w-6 border", PORTRAIT_BACKDROP)}
                  hero={heroesById.get(heroId)}
                  heroId={heroId}
                />
                <span className='absolute inset-0 flex items-center justify-center rounded-md bg-background/75 opacity-0 transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100'>
                  <X aria-hidden className='h-3 w-3' />
                </span>
              </button>
            );
          })}
        </span>
        <span className='shrink-0 font-mono text-[11.5px] text-muted-foreground'>
          {t("stats.party.picker.count", {
            size: selected.length,
            max,
          })}
        </span>
      </div>
      <SearchInput
        className='h-9'
        onChange={(event) => setQuery(event.target.value)}
        placeholder={t("stats.party.picker.search")}
        value={query}
      />
      {shown.length === 0 ? (
        <p className='py-6 text-center text-muted-foreground text-xs'>
          {t("stats.party.picker.noMatch", { query: query.trim() })}
        </p>
      ) : (
        <div className='grid max-h-[340px] grid-cols-5 gap-2 overflow-y-auto pr-1'>
          {shown.map((hero) => {
            const isPicked = selected.includes(hero.id);
            return (
              <button
                aria-label={hero.name}
                aria-pressed={isPicked}
                className='relative rounded-[10px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-40'
                disabled={
                  (isFull && !isPicked && max > 1) ||
                  disabledIds.includes(hero.id)
                }
                key={hero.id}
                onClick={() => onToggle(hero.id)}
                title={hero.name}
                type='button'>
                <HeroAvatar
                  className={cn(
                    "aspect-square h-auto w-full rounded-[10px] border",
                    PORTRAIT_BACKDROP,
                    isPicked
                      ? "border-2 border-primary"
                      : "border-foreground/[0.08] hover:border-foreground/30",
                  )}
                  hero={hero}
                  heroId={hero.id}
                />
                {isPicked && (
                  <span className='absolute top-0.5 right-0.5 flex h-4 w-4 items-center justify-center rounded-full bg-primary text-primary-foreground'>
                    <Check aria-hidden className='h-2.5 w-2.5' />
                  </span>
                )}
              </button>
            );
          })}
        </div>
      )}
      <p className='text-[11.5px] text-muted-foreground'>{hint}</p>
    </Card>
  );
};
