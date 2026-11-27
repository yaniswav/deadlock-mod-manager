import { CheckIcon } from "@phosphor-icons/react";
import { useTranslation } from "react-i18next";
import { HeroIcon } from "@/components/heroes/hero-icon";
import {
  flameTier,
  heroTier,
  type MainRoster,
} from "@/lib/squads/main-priorities";
import { cn } from "@/lib/utils";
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
          "main-flame group relative flex flex-col items-center gap-1 rounded-md border p-1.5 text-xs transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-40 data-[state=open]:border-primary",
          picked
            ? "border-primary bg-primary/15 text-foreground"
            : "border-border/50 text-muted-foreground hover:border-primary/60 hover:text-foreground",
        )}
        data-tier={flameTier(tier)}
        disabled={full}
        title={full ? t("squads.advanced.rosterFull") : undefined}
        type='button'>
        <span className='relative'>
          <HeroIcon
            className={cn(
              "h-14 w-11 transition-[filter]",
              !picked && "grayscale-[60%] group-hover:grayscale-0",
            )}
            hero={hero}
            variant='card'
          />
          {picked && (
            <CheckIcon
              aria-hidden
              className='absolute top-0.5 right-0.5 size-3.5 rounded-full bg-primary p-0.5 text-primary-foreground'
              weight='bold'
            />
          )}
          {tier !== "default" && (
            <MainHeroTierBadge
              className='-translate-x-1/2 absolute bottom-0.5 left-1/2 shadow-sm'
              tier={tier}
            />
          )}
        </span>
        <span className='w-full truncate text-center'>{hero}</span>
        {picked && tier === "default" && (
          <span className='sr-only'>{t("squads.advanced.inRoster")}</span>
        )}
      </button>
    </MainHeroTierMenu>
  );
};
