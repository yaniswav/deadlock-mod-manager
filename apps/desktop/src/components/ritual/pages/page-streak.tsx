import { useTranslation } from "react-i18next";
import type { RitualStory } from "@/lib/ritual/story";
import { RitualFigure, RitualHeading } from "../ritual-figure";
import { Reveal, type RitualVars } from "../ritual-motion";

const MAX_MARKERS = 24;

/** Shrines: the longest run of wins, one lit shrine per win. */
export const PageStreak = ({ story }: { story: RitualStory }) => {
  const { t } = useTranslation();
  const streak = story.moments.longestWinStreak;
  return (
    <div className='flex flex-1 flex-col gap-8'>
      <RitualHeading>{t("ritual.streak.title")}</RitualHeading>
      <RitualFigure
        delay={400}
        label={t("ritual.streak.label")}
        size='giant'
        value={streak}
      />
      <div className='flex flex-wrap gap-3'>
        {Array.from({ length: Math.min(streak, MAX_MARKERS) }, (_, win) => {
          const style: RitualVars = { "--d": `${700 + win * 110}ms` };
          return (
            <span
              className='ritual-ignite size-4 rotate-45 border border-primary bg-primary/80 shadow-[0_0_12px_2px_hsl(var(--primary)/0.6)]'
              key={win}
              style={style}
            />
          );
        })}
      </div>
      <Reveal className='mt-auto' delay={1600}>
        <p className='text-[15px] leading-snug'>{t("ritual.streak.line")}</p>
      </Reveal>
    </div>
  );
};
