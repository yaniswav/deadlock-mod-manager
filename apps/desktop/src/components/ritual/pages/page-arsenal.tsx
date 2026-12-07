import { useTranslation } from "react-i18next";
import type { RitualStory } from "@/lib/ritual/story";
import { RitualFigure, RitualHeading } from "../ritual-figure";
import { Reveal } from "../ritual-motion";

/** Guardian: the library, the part of the year only the mod manager knows. */
export const PageArsenal = ({ story }: { story: RitualStory }) => {
  const { t } = useTranslation();
  const { arsenal } = story;
  const skins = arsenal.looks.reduce((sum, look) => sum + look.skins, 0);
  return (
    <div className='flex flex-1 flex-col gap-8'>
      <RitualHeading>{t("ritual.arsenal.title")}</RitualHeading>
      <RitualFigure
        delay={400}
        label={t("ritual.arsenal.installed")}
        size='giant'
        value={arsenal.installed}
      />
      <RitualFigure
        delay={900}
        label={t("ritual.arsenal.skinsOn", { count: arsenal.looks.length })}
        size='xl'
        value={skins}
      />
      <Reveal className='mt-auto' delay={1500}>
        <p className='text-[15px] leading-snug'>
          {t("ritual.arsenal.line", { hero: arsenal.looks[0]?.hero ?? "" })}
        </p>
      </Reveal>
    </div>
  );
};
