import { Button } from "@deadlock-mods/ui/components/button";
import { XIcon } from "@phosphor-icons/react";
import { useTranslation } from "react-i18next";
import { HeroIcon } from "@/components/heroes/hero-icon";

type MainHeroChipsProps = {
  heroes: readonly string[];
  onRemove: (hero: string) => void;
};

export const MainHeroChips = ({ heroes, onRemove }: MainHeroChipsProps) => {
  const { t } = useTranslation();

  return (
    <ul className='flex flex-wrap gap-1.5'>
      {heroes.map((hero) => (
        <li
          className='flex items-center gap-1.5 rounded-md border py-0.5 pr-0.5 pl-1.5 text-sm'
          key={hero}>
          <HeroIcon hero={hero} />
          <span>{hero}</span>
          <Button
            aria-label={t("squads.firstUse.removeHero", { hero })}
            className='size-6'
            onClick={() => onRemove(hero)}
            size='icon'
            title={t("squads.firstUse.removeHero", { hero })}
            variant='ghost'>
            <XIcon className='size-3' />
          </Button>
        </li>
      ))}
    </ul>
  );
};
