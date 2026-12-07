import { useTranslation } from "react-i18next";
import type { RitualStory } from "@/lib/ritual/story";
import { RitualFigure } from "../ritual-figure";
import { Reveal } from "../ritual-motion";

/** The opening: the period, then the matches it held. */
export const PageIntro = ({ story }: { story: RitualStory }) => {
  const { t } = useTranslation();
  return (
    <div className='flex flex-1 flex-col justify-between'>
      <Reveal delay={150} kind='wipe'>
        <p className='font-semibold text-[11px] text-primary uppercase tracking-[0.4em]'>
          {story.period}
        </p>
        <h1 className='mt-3 font-bold font-primary text-[58px] leading-[0.86]'>
          {t("ritual.title")}
        </h1>
      </Reveal>
      <RitualFigure
        delay={700}
        label={t("ritual.intro.matches", {
          hours: Math.round(story.ritual.seconds / 3600),
        })}
        size='giant'
        value={story.ritual.matches}
      />
      <Reveal delay={1500}>
        <p className='text-primary text-xs uppercase tracking-[0.3em]'>
          {t("ritual.intro.push")}
        </p>
      </Reveal>
    </div>
  );
};
