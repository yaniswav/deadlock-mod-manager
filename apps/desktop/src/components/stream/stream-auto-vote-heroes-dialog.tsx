import { Button } from "@deadlock-mods/ui/components/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "@deadlock-mods/ui/components/dialog";
import { toast } from "@deadlock-mods/ui/components/sonner";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@deadlock-mods/ui/components/tooltip";
import {
  CheckIcon,
  ProhibitIcon,
  SparkleIcon,
  UsersThreeIcon,
  XIcon,
} from "@phosphor-icons/react";
import { useMutation } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { HeroIcon } from "@/components/heroes/hero-icon";
import {
  HERO_CARD_PICKED_GLOW,
  HeroSelectAddHint,
  HeroSelectCard,
} from "@/components/squads/hero-select-card";
import { useSelectableHeroes } from "@/components/squads/use-selectable-heroes";
import { heroesByTier } from "@/lib/squads/main-priorities";
import { useSuggestedMainHeroes } from "@/lib/squads/use-suggested-main-heroes";
import { usePersistedStore } from "@/lib/store";
import { cn } from "@/lib/utils";

type StreamAutoVoteHeroesDialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Heroes with enough clean skins to vote on. */
  votable: readonly string[];
};

/** The Squads hero select screen, for the heroes auto votes take turns on. */
export const StreamAutoVoteHeroesDialog = ({
  open,
  onOpenChange,
  votable,
}: StreamAutoVoteHeroesDialogProps) => {
  const { t } = useTranslation();
  const heroes = usePersistedStore((state) => state.streamAutoVote.heroes);
  const setAutoVote = usePersistedStore((state) => state.setStreamAutoVote);
  const mainHeroes = usePersistedStore((state) => state.mainHeroes);
  const mainPriorities = usePersistedStore((state) => state.mainPriorities);
  const suggestion = useSuggestedMainHeroes(null);
  const setHeroes = (next: readonly string[]) =>
    setAutoVote({ heroes: [...next] });
  const addVotable = (more: readonly string[]) =>
    setHeroes([
      ...heroes,
      ...more.filter(
        (hero) => votable.includes(hero) && !heroes.includes(hero),
      ),
    ]);
  const suggest = useMutation({
    mutationFn: suggestion.suggest,
    onSuccess: (played) => {
      if (played.length === 0) {
        toast.info(t("squads.advanced.mainHeroesNoHistory"));
        return;
      }
      addVotable(played);
    },
  });
  const mains = heroesByTier(mainHeroes, mainPriorities);
  const votableMains = mains.filter((hero) => votable.includes(hero));
  const all = useSelectableHeroes(heroes);
  const toggle = (hero: string) =>
    setHeroes(
      heroes.includes(hero)
        ? heroes.filter((entry) => entry !== hero)
        : [...heroes, hero],
    );

  return (
    <Dialog onOpenChange={onOpenChange} open={open}>
      <DialogContent className='flex max-h-[90vh] w-[calc(100vw-2rem)] flex-col gap-0 overflow-hidden rounded-2xl p-0 sm:max-w-[1040px] sm:rounded-2xl [&>button:last-child]:top-[37px] [&>button:last-child]:right-7 [&>button:last-child>svg]:size-[18px]'>
        <header className='flex flex-wrap items-center gap-4 border-b py-[22px] pr-16 pl-7'>
          <div className='flex min-w-0 flex-1 flex-col gap-1'>
            <DialogTitle className='font-bold text-xl leading-[26px]'>
              {t("streamOverlay.autoVote.heroesDialog.title")}
            </DialogTitle>
            <DialogDescription className='text-[13px] leading-[17px]'>
              {t("streamOverlay.autoVote.heroesDialog.description")}
            </DialogDescription>
          </div>
          {mains.length > 0 && (
            <span
              title={
                votableMains.length > 0
                  ? undefined
                  : t("streamOverlay.autoVote.heroesDialog.useMainsNone")
              }>
              <Button
                disabled={votableMains.length === 0}
                icon={<UsersThreeIcon />}
                onClick={() => setHeroes(votableMains)}
                size='sm'
                variant='outline'>
                {t("streamOverlay.autoVote.heroesDialog.useMains")}
              </Button>
            </span>
          )}
          <Button
            disabled={suggest.isPending}
            icon={<SparkleIcon />}
            onClick={() => suggest.mutate()}
            size='sm'
            variant='outline'>
            {suggest.isPending
              ? t("squads.advanced.mainHeroesSuggesting")
              : t("squads.advanced.mainHeroesSuggest")}
          </Button>
        </header>
        <div className='flex min-h-0 flex-1 flex-col gap-6 overflow-y-auto px-7 py-[22px]'>
          <section className='flex flex-col gap-3'>
            <h3 className='font-bold text-[#A39C90] text-[11px] uppercase leading-[14px] tracking-[1px]'>
              {t("streamOverlay.autoVote.heroesDialog.list")}
            </h3>
            {heroes.length === 0 ? (
              <p className='rounded-md border border-dashed px-3 py-2 text-muted-foreground text-sm'>
                {t("streamOverlay.autoVote.heroesEmpty")}
              </p>
            ) : (
              <ol className='flex flex-wrap gap-2'>
                {heroes.map((hero, index) => (
                  <li
                    className='flex items-center gap-2 rounded-md border border-primary/40 bg-primary/10 py-1 pr-1 pl-1.5 text-sm'
                    key={hero}>
                    <span className='w-4 text-center font-mono text-muted-foreground text-xs'>
                      {index + 1}
                    </span>
                    <HeroIcon hero={hero} />
                    {hero}
                    <Button
                      aria-label={t(
                        "streamOverlay.autoVote.heroesDialog.remove",
                        { hero },
                      )}
                      icon={<XIcon />}
                      onClick={() => toggle(hero)}
                      size='icon'
                      variant='ghost'
                    />
                  </li>
                ))}
              </ol>
            )}
          </section>
          <section className='flex flex-col gap-2 border-t pt-4'>
            <h3 className='flex items-center gap-2 font-bold text-[#A39C90] text-[11px] leading-[14px]'>
              <span className='uppercase tracking-[1px]'>
                {t("squads.heroes.mains.allHeroes")}
              </span>
              <span className='ml-auto font-normal text-muted-foreground text-xs'>
                {t("streamOverlay.autoVote.heroesDialog.gridHint")}
              </span>
            </h3>
            <div
              aria-label={t("streamOverlay.autoVote.heroes")}
              className='grid grid-cols-[repeat(auto-fill,72px)] justify-center gap-2 p-4'
              role='group'>
              {all.map((hero) => {
                const turn = heroes.indexOf(hero) + 1;
                const picked = turn > 0;
                const blocked = !picked && !votable.includes(hero);
                const label = blocked
                  ? t("streamOverlay.autoVote.heroesDialog.notVotable", {
                      hero,
                    })
                  : picked
                    ? t("streamOverlay.autoVote.heroesDialog.picked", {
                        hero,
                        turn,
                      })
                    : t("streamOverlay.autoVote.heroesDialog.out", { hero });
                return (
                  <Tooltip key={hero}>
                    <TooltipTrigger asChild>
                      <HeroSelectCard
                        aria-label={label}
                        aria-pressed={picked}
                        corner={
                          picked ? (
                            <span className='absolute -bottom-[5px] -left-[5px] z-[3] grid h-[17px] min-w-[19px] place-items-center rounded-[2px_7px_2px_2px] bg-[hsl(var(--tier))] px-1 font-bold font-mono text-[11px] text-[hsl(var(--main-tier-ink))] leading-none'>
                              {turn}
                            </span>
                          ) : blocked ? (
                            <span
                              aria-hidden
                              className='absolute -bottom-[5px] -left-[5px] z-[3] grid h-[17px] w-[19px] place-items-center rounded-[2px_7px_2px_2px] bg-muted text-muted-foreground'>
                              <ProhibitIcon className='size-3' />
                            </span>
                          ) : (
                            <HeroSelectAddHint />
                          )
                        }
                        className={cn(
                          // Pickable heroes stay readable; heroes without enough skins sink back.
                          blocked
                            ? "border-dashed opacity-100 disabled:opacity-100 [&>span:first-child]:brightness-[0.18]"
                            : !picked &&
                                "[&>span:first-child]:brightness-[0.7] [&>span:first-child]:grayscale-[0.25] hover:[&>span:first-child]:brightness-100 hover:[&>span:first-child]:grayscale-0",
                        )}
                        disabled={blocked}
                        glow={HERO_CARD_PICKED_GLOW}
                        hero={hero}
                        onClick={() => toggle(hero)}
                        picked={picked}
                        // A disabled button may never open the tooltip.
                        title={blocked ? label : undefined}
                      />
                    </TooltipTrigger>
                    <TooltipContent>{blocked ? label : hero}</TooltipContent>
                  </Tooltip>
                );
              })}
            </div>
          </section>
        </div>
        <footer className='flex justify-end border-t px-7 py-4'>
          <Button icon={<CheckIcon />} onClick={() => onOpenChange(false)}>
            {t("squads.advanced.mainHeroesDone")}
          </Button>
        </footer>
      </DialogContent>
    </Dialog>
  );
};
