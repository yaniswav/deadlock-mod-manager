import { useTranslation } from "react-i18next";
import type { RitualStory } from "@/lib/ritual/story";
import { RitualFigure, RitualHeading } from "../ritual-figure";
import { Reveal } from "../ritual-motion";

/** Base Guardian: the day with the most matches. */
export const PageDay = ({
  story,
  busiest,
}: {
  story: RitualStory;
  busiest: NonNullable<RitualStory["moments"]["busiestDay"]>;
}) => {
  const { t, i18n } = useTranslation();
  const [year, month, day] = busiest.day.split("-").map(Number);
  const date = new Date(
    year ?? 0,
    (month ?? 1) - 1,
    day ?? 1,
  ).toLocaleDateString(i18n.language, {
    weekday: "long",
    day: "numeric",
    month: "long",
  });
  return (
    <div className='flex flex-1 flex-col gap-8'>
      <RitualHeading>{t("ritual.day.title")}</RitualHeading>
      <RitualFigure
        delay={400}
        label={t("ritual.day.matches")}
        size='giant'
        value={busiest.matches}
      />
      <Reveal className='mt-auto' delay={1100}>
        <p className='font-primary text-[30px] capitalize leading-[0.95]'>
          {date}
        </p>
        <p className='mt-2 text-[13px] text-[oklch(0.85_0.03_85/0.75)]'>
          {t("ritual.day.line", {
            share: Math.round((busiest.matches / story.ritual.matches) * 100),
          })}
        </p>
      </Reveal>
    </div>
  );
};
