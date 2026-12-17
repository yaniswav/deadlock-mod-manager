import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@deadlock-mods/ui/components/tooltip";
import { MAX_MAIN_HEROES } from "@deadlock-mods/shared";
import { useTranslation } from "react-i18next";
import { heroTier, type MainRoster } from "@/lib/squads/main-priorities";
import {
  HERO_CARD_PICKED_GLOW,
  HeroSelectAddHint,
  HeroSelectCard,
} from "./hero-select-card";
import { MainHeroTierBadge } from "./main-hero-tier-badge";
import { MainHeroTierMenu } from "./main-hero-tier-menu";

const TIER_GLOW = {
  top: "[--tier:var(--main-tier-top)] shadow-[0_0_0_1px_hsl(var(--tier)/0.55),0_0_22px_5px_hsl(var(--tier)/0.6),0_8px_14px_rgb(0_0_0/0.6)]",
  high: "[--tier:var(--main-tier-priority)] shadow-[0_0_0_1px_hsl(var(--tier)/0.45),0_0_12px_2px_hsl(var(--tier)/0.5),0_8px_14px_rgb(0_0_0/0.6)]",
  default: HERO_CARD_PICKED_GLOW,
} as const;

type MainHeroCardProps = {
  hero: string;
  roster: MainRoster;
  onChange: (roster: MainRoster) => void;
};

/** One hero of the select screen: greyed until picked, then lit in its tier's colour. */
export const MainHeroCard = ({ hero, roster, onChange }: MainHeroCardProps) => {
  const { t } = useTranslation();
  const picked = roster.heroes.includes(hero);
  const full = !picked && roster.heroes.length >= MAX_MAIN_HEROES;
  const tier = heroTier(roster.priorities, hero);
  const label = full
    ? t("squads.advanced.rosterFull", { hero })
    : picked
      ? t(`squads.advanced.heroState.${tier}`, { hero })
      : t("squads.heroes.mains.heroOut", { hero });

  return (
    <Tooltip>
      <MainHeroTierMenu hero={hero} onChange={onChange} roster={roster}>
        <TooltipTrigger asChild>
          <HeroSelectCard
            aria-label={label}
            corner={
              picked ? (
                tier !== "default" && (
                  <span className='absolute -bottom-[5px] -left-[5px] z-[3]'>
                    <MainHeroTierBadge tier={tier} />
                  </span>
                )
              ) : (
                <HeroSelectAddHint />
              )
            }
            disabled={full}
            glow={TIER_GLOW[tier]}
            hero={hero}
            picked={picked}
            title={full ? label : undefined}
          />
        </TooltipTrigger>
      </MainHeroTierMenu>
      <TooltipContent>{hero}</TooltipContent>
    </Tooltip>
  );
};
