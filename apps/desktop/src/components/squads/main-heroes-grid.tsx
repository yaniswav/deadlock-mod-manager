import { useTranslation } from "react-i18next";
import type { MainRoster } from "@/lib/squads/main-priorities";
import { MainHeroCard } from "./main-hero-card";
import { useSelectableHeroes } from "./use-selectable-heroes";

type MainHeroesGridProps = {
  roster: MainRoster;
  onChange: (roster: MainRoster) => void;
};

/** Every hero, select-screen style; a click opens the hero's tier menu. */
export const MainHeroesGrid = ({ roster, onChange }: MainHeroesGridProps) => {
  const { t } = useTranslation();
  const heroes = useSelectableHeroes(roster.heroes);

  return (
    <div
      aria-label={t("squads.heroes.mains.allHeroes")}
      className='grid grid-cols-[repeat(auto-fill,72px)] justify-center gap-2 p-4'
      role='group'>
      {heroes.map((hero) => (
        <MainHeroCard
          hero={hero}
          key={hero}
          onChange={onChange}
          roster={roster}
        />
      ))}
    </div>
  );
};
