import { useTranslation } from "react-i18next";
import type { RitualStory } from "@/lib/ritual/story";
import { RitualFigure } from "../ritual-figure";
import { Reveal } from "../ritual-motion";

/** Walker: the hero played the most, named large over their art. */
export const PageHero = ({ story }: { story: RitualStory }) => {
  const { t } = useTranslation();
  const { ritual, heroesById } = story;
  const main = [...ritual.heroes].sort((a, b) => b.matches - a.matches)[0];
  if (!main) return null;
  const hero = heroesById.get(main.heroId);
  const share = Math.round((main.matches / ritual.matches) * 100);
  return (
    <div className='flex flex-1 flex-col justify-end gap-6'>
      <Reveal delay={200}>
        <p className='text-[15px]'>{t("ritual.hero.kicker", { share })}</p>
      </Reveal>
      <Reveal delay={350} kind='wipe'>
        <h2 className='break-words font-bold font-primary text-[76px] uppercase leading-[0.82]'>
          {hero?.name}
        </h2>
      </Reveal>
      <div className='flex gap-7'>
        <RitualFigure
          delay={900}
          label={t("ritual.hero.matches")}
          value={main.matches}
        />
        <RitualFigure
          delay={1100}
          format={(value) => `${Math.round(value)}%`}
          label={t("ritual.hero.winrate")}
          value={(main.wins / main.matches) * 100}
        />
      </div>
    </div>
  );
};
