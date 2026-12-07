import { useTranslation } from "react-i18next";
import type { RitualStory } from "@/lib/ritual/story";
import { formatCompact } from "@/lib/stats/format";
import { cn } from "@/lib/utils";
import { RitualHeading } from "../ritual-figure";
import { Reveal } from "../ritual-motion";
import { URN_FILLED_MS, useSoulsLanded } from "../soul-urn";

/** Walker: every soul of the period, counted only as each one lands in the urn. */
export const PageSouls = ({ story }: { story: RitualStory }) => {
  const { t } = useTranslation();
  const { ritual } = story;
  const { share, full } = useSoulsLanded();
  return (
    <div className='flex flex-1 flex-col gap-6'>
      <RitualHeading>{t("ritual.souls.title")}</RitualHeading>
      <div className='mt-auto flex flex-col gap-1.5'>
        <span
          className={cn(
            "font-bold font-primary text-[112px] tabular-nums leading-[0.85] transition-colors duration-500",
            full && "text-[oklch(0.93_0.08_205)]",
          )}>
          {formatCompact(ritual.souls * share, 1)}
        </span>
        <span className='text-[15px] text-[oklch(0.85_0.03_85/0.75)]'>
          {t("ritual.souls.total")}
        </span>
      </div>
      <Reveal delay={URN_FILLED_MS + 250}>
        <p className='text-[15px] leading-snug'>
          {t("ritual.souls.perMatchLine", {
            souls: formatCompact(ritual.souls / ritual.matches, 1),
          })}
        </p>
      </Reveal>
    </div>
  );
};
