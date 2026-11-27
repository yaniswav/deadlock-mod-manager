import { CheckIcon } from "@phosphor-icons/react";
import { useTranslation } from "react-i18next";
import { HeroIcon } from "@/components/heroes/hero-icon";
import { heroTier, type MainRoster } from "@/lib/squads/main-priorities";
import { cn } from "@/lib/utils";
import { MainHeroFlame } from "./main-hero-flame";
import { MainHeroTierBadge } from "./main-hero-tier-badge";
import { MainHeroTierMenu } from "./main-hero-tier-menu";

type MainHeroCardProps = {
  hero: string;
  roster: MainRoster;
  onChange: (roster: MainRoster) => void;
  /** True when the roster is full and this hero is not in it. */
  full: boolean;
};

export const MainHeroCard = ({
  hero,
  roster,
  onChange,
  full,
}: MainHeroCardProps) => {
  const { t } = useTranslation();
  const picked = roster.heroes.includes(hero);
  const tier = heroTier(roster.priorities, hero);

  return (
    <MainHeroTierMenu hero={hero} onChange={onChange} roster={roster}>
      <button
        className={cn(
          "group relative isolate flex flex-col items-center gap-1 rounded-md border p-1.5 text-xs transition-[translate,border-color,color,box-shadow] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-40 motion-safe:enabled:hover:-translate-y-0.5 motion-safe:enabled:focus-visible:-translate-y-0.5 data-[state=open]:border-primary",
          picked
            ? "border-primary bg-primary/15 text-foreground enabled:hover:shadow-md"
            : "border-border/50 text-muted-foreground enabled:hover:border-primary/70 enabled:hover:border-dashed enabled:hover:text-foreground enabled:focus-visible:border-dashed",
        )}
        disabled={full}
        title={full ? t("squads.advanced.rosterFull") : undefined}
        type='button'>
        <span className='relative'>
          <HeroIcon
            className={cn(
              "h-14 w-11 transition-[filter]",
              !picked &&
                "grayscale-[60%] group-hover:grayscale-0 group-focus-visible:grayscale-0",
            )}
            hero={hero}
            variant='card'
          />
          {picked && (
            <CheckIcon
              aria-hidden
              className='absolute top-0.5 right-0.5 z-[2] size-3.5 rounded-full bg-primary p-0.5 text-primary-foreground'
              weight='bold'
            />
          )}
          {tier !== "default" && (
            <MainHeroTierBadge
              className='absolute top-0.5 left-0.5 z-[2] shadow-sm'
              compact
              tier={tier}
            />
          )}
          {!picked && !full && (
            <span
              aria-hidden
              className='-translate-x-1/2 pointer-events-none absolute bottom-1 left-1/2 z-[2] whitespace-nowrap rounded-sm bg-background/90 px-1 py-px font-medium text-[10px] text-foreground opacity-0 transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100'>
              {t("squads.advanced.clickToAdd")}
            </span>
          )}
        </span>
        <MainHeroFlame tier={tier} />
        <span className='relative z-[2] w-full truncate text-center [text-shadow:0_1px_2px_rgb(0_0_0/0.95),0_0_4px_rgb(0_0_0/0.85)]'>
          {hero}
        </span>
        {picked && tier === "default" && (
          <span className='sr-only'>{t("squads.advanced.inRoster")}</span>
        )}
      </button>
    </MainHeroTierMenu>
  );
};
