import { useTranslation } from "react-i18next";
import type { RitualStory } from "@/lib/ritual/story";
import { formatCompact } from "@/lib/stats/format";
import { RitualFigure, RitualHeading } from "../ritual-figure";
import { Reveal } from "../ritual-motion";

/** Walker: every soul of the period. */
export const PageSouls = ({ story }: { story: RitualStory }) => {
  const { t } = useTranslation();
  const { ritual } = story;
  const perMatch = ritual.souls / ritual.matches;
  return (
    <div className='flex flex-1 flex-col gap-8'>
      <RitualHeading>{t("ritual.souls.title")}</RitualHeading>
      <RitualFigure
        delay={400}
        format={(value) => formatCompact(value, 1)}
        label={t("ritual.souls.total")}
        size='giant'
        value={ritual.souls}
      />
      <RitualFigure
        delay={1000}
        format={(value) => formatCompact(value, 1)}
        label={t("ritual.souls.perMatch")}
        size='xl'
        value={perMatch}
      />
      <Reveal className='mt-auto' delay={1700}>
        <p className='text-[15px] leading-snug'>{t("ritual.souls.line")}</p>
      </Reveal>
    </div>
  );
};
