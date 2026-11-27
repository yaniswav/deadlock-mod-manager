import { useTranslation } from "react-i18next";
import { HeroIcon } from "@/components/heroes/hero-icon";
import {
  heroesByTier,
  heroTier,
  type MainRoster,
} from "@/lib/squads/main-priorities";
import { MainHeroFlame } from "./main-hero-flame";
import { MainHeroTierBadge } from "./main-hero-tier-badge";
import { MainHeroTierMenu } from "./main-hero-tier-menu";

type MainHeroRosterProps = {
  roster: MainRoster;
  onChange: (roster: MainRoster) => void;
};

/** The picked heroes as squads see them, numbered in the order they claim a hero. */
export const MainHeroRoster = ({ roster, onChange }: MainHeroRosterProps) => {
  const { t } = useTranslation();

  if (roster.heroes.length === 0) {
    return (
      <p className='rounded-md border border-dashed px-3 py-2 text-muted-foreground text-sm'>
        {t("squads.advanced.rosterEmpty")}
      </p>
    );
  }

  return (
    <ol
      aria-label={t("squads.advanced.roster")}
      className='flex flex-wrap gap-1.5'>
      {heroesByTier(roster.heroes, roster.priorities).map((hero, index) => {
        const tier = heroTier(roster.priorities, hero);
        return (
          <li className='flex items-center gap-1' key={hero}>
            <span
              aria-hidden
              className='min-w-3 text-right font-semibold text-muted-foreground text-xs tabular-nums'>
              {index + 1}
            </span>
            <MainHeroTierMenu hero={hero} onChange={onChange} roster={roster}>
              <button
                className='flex items-center gap-1.5 rounded-md border border-primary/40 bg-primary/10 py-0.5 pr-1.5 pl-0.5 text-sm transition-colors hover:border-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring data-[state=open]:border-primary'
                type='button'>
                <span className='relative isolate'>
                  <HeroIcon className='size-6' hero={hero} />
                  <MainHeroFlame size='icon' tier={tier} />
                </span>
                <span>{hero}</span>
                {tier !== "default" && <MainHeroTierBadge tier={tier} />}
              </button>
            </MainHeroTierMenu>
          </li>
        );
      })}
    </ol>
  );
};
