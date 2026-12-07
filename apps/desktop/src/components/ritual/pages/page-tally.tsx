import { useTranslation } from "react-i18next";
import type { RitualStory } from "@/lib/ritual/story";
import { formatCompact, formatThousands } from "@/lib/stats/format";
import { Reveal } from "../ritual-motion";

/** Patron: the whole period on one page. Only the player's own numbers. */
export const PageTally = ({ story }: { story: RitualStory }) => {
  const { t } = useTranslation();
  const { ritual, moments, arsenal, heroesById } = story;
  const main = [...ritual.heroes].sort((a, b) => b.matches - a.matches)[0];
  const skins = arsenal.looks.reduce((sum, look) => sum + look.skins, 0);
  const lines: [string, string][] = [
    [t("ritual.tally.matches"), String(ritual.matches)],
    [t("ritual.tally.hours"), String(Math.round(ritual.seconds / 3600))],
    [t("ritual.tally.souls"), formatCompact(ritual.souls, 1)],
    [t("ritual.tally.main"), heroesById.get(main?.heroId ?? -1)?.name ?? "–"],
    [t("ritual.tally.streak"), String(moments.longestWinStreak)],
    [
      t("ritual.tally.bestPace"),
      ritual.biggestPush
        ? formatThousands(ritual.biggestPush.soulsPerMinute)
        : "–",
    ],
    [
      t("ritual.tally.arsenal"),
      t("ritual.tally.arsenalValue", { installed: arsenal.installed, skins }),
    ],
  ];
  return (
    <div className='flex flex-1 flex-col'>
      <Reveal delay={100} kind='wipe'>
        <p className='font-semibold text-[11px] text-primary uppercase tracking-[0.4em]'>
          {story.period}
        </p>
        <h2 className='mt-2 font-bold font-primary text-[44px] leading-[0.88]'>
          {t("ritual.title")}
        </h2>
      </Reveal>
      <dl className='mt-auto flex flex-col'>
        {lines.map(([label, value], index) => (
          <Reveal delay={400 + index * 120} key={label}>
            <div className='flex items-baseline justify-between gap-4 border-[oklch(0.85_0.09_85/0.25)] border-b py-2'>
              <dt className='text-[13px] text-[oklch(0.85_0.03_85/0.75)]'>
                {label}
              </dt>
              <dd className='font-bold font-primary text-[24px] tabular-nums'>
                {value}
              </dd>
            </div>
          </Reveal>
        ))}
      </dl>
      <Reveal delay={1400}>
        <p className='mt-4 text-[10px] text-[oklch(0.85_0.03_85/0.55)]'>
          {t("ritual.tally.footer")}
        </p>
      </Reveal>
    </div>
  );
};
