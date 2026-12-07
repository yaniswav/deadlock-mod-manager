import { useTranslation } from "react-i18next";
import { HeroIcon } from "@/components/heroes/hero-icon";
import type { RitualStory } from "@/lib/ritual/story";
import { formatCompact } from "@/lib/stats/format";
import { RitualHeading } from "../ritual-figure";
import { Reveal } from "../ritual-motion";

const SHOWN = 5;

/** Walker: the five heroes who gathered the most souls, a stair down from first. */
export const PageHeroes = ({ story }: { story: RitualStory }) => {
  const { t } = useTranslation();
  const heroes = story.ritual.heroes.slice(0, SHOWN);
  return (
    <div className='flex flex-1 flex-col gap-6'>
      <RitualHeading>{t("ritual.heroes.title")}</RitualHeading>
      <ol className='mt-auto flex flex-col gap-2'>
        {heroes.map((entry, rank) => {
          const name = story.heroesById.get(entry.heroId)?.name ?? "";
          return (
            <Reveal
              as='li'
              className='flex items-center gap-3 border-[oklch(0.85_0.09_85/0.2)] border-b pb-2'
              delay={350 + rank * 140}
              key={entry.heroId}>
              <span
                className='flex w-full items-center gap-3'
                style={{ paddingLeft: rank * 10 }}>
                <span className='w-6 font-bold font-primary text-2xl text-primary'>
                  {rank + 1}
                </span>
                <HeroIcon
                  className='h-11 w-11 shrink-0 rounded-[3px]'
                  hero={name}
                />
                <span className='min-w-0 flex-1'>
                  <span className='block truncate font-semibold text-[15px]'>
                    {name}
                  </span>
                  <span className='text-[11px] text-[oklch(0.85_0.03_85/0.7)]'>
                    {t("ritual.heroes.line", {
                      souls: formatCompact(entry.souls, 1),
                      count: entry.matches,
                    })}
                  </span>
                </span>
              </span>
            </Reveal>
          );
        })}
      </ol>
    </div>
  );
};
