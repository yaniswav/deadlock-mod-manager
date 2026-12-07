import { useTranslation } from "react-i18next";
import type { RitualStory } from "@/lib/ritual/story";
import { formatCompact } from "@/lib/stats/format";
import { Beat } from "../ritual-motion";
import { URN_FILLED_MS, useSoulsLanded } from "../soul-urn";
import { ColumnHeading, FIGURE_MS, SLAM_IMPACT_MS } from "../text-columns-kit";

/** Walker: every soul of the period, counted only as each one lands in the urn. */
export const PageSouls = ({ story }: { story: RitualStory }) => {
  const { t } = useTranslation();
  const { ritual } = story;
  const { share, full } = useSoulsLanded();
  const count = formatCompact(ritual.souls * share, 1);
  return (
    <div className='flex flex-1 flex-col gap-6'>
      <ColumnHeading>{t("ritual.souls.title")}</ColumnHeading>
      <div className='mt-auto flex flex-col gap-1.5'>
        <Beat
          as='span'
          className='relative block origin-left font-bold font-primary text-[112px] tabular-nums leading-[0.85]'
          delay={FIGURE_MS}
          role='slam'>
          {count}
          {full && (
            <span
              aria-hidden
              className='ritual-deco absolute inset-0 text-[oklch(0.93_0.08_205)]'>
              {count}
            </span>
          )}
        </Beat>
        <Beat
          as='span'
          className='block text-[15px] text-[oklch(0.85_0.03_85/0.75)]'
          delay={FIGURE_MS + SLAM_IMPACT_MS}
          role='deco'>
          {t("ritual.souls.total")}
        </Beat>
      </div>
      <Beat
        as='p'
        className='text-[15px] leading-snug'
        delay={URN_FILLED_MS + 120}
        role='support'>
        {t("ritual.souls.perMatchLine", {
          souls: formatCompact(ritual.souls / ritual.matches, 1),
        })}
      </Beat>
    </div>
  );
};
