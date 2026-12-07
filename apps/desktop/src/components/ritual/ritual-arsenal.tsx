import { useTranslation } from "react-i18next";
import { HeroIcon } from "@/components/heroes/hero-icon";
import type { RitualArsenal as Arsenal } from "@/lib/ritual/ritual";
import type { LocalMod } from "@/types/mods";
import { RitualFigure } from "./ritual-figure";

const SHOWN_HEROES = 5;

/** What the library holds: the part of the year only the mod manager knows. */
export const RitualArsenal = ({ arsenal }: { arsenal: Arsenal<LocalMod> }) => {
  const { t } = useTranslation();
  const skins = arsenal.looks.reduce((sum, look) => sum + look.skins, 0);

  return (
    <div className='flex flex-col gap-6'>
      <div className='flex flex-wrap gap-x-12 gap-y-5'>
        <RitualFigure
          label={t("ritual.arsenal.installed")}
          value={String(arsenal.installed)}
        />
        <RitualFigure label={t("ritual.arsenal.skins")} value={String(skins)} />
        <RitualFigure
          label={t("ritual.arsenal.heroes")}
          value={String(arsenal.looks.length)}
        />
      </div>
      {arsenal.looks.length > 0 && (
        <ol className='flex flex-wrap gap-3'>
          {arsenal.looks.slice(0, SHOWN_HEROES).map((look) => (
            <li
              className='relative w-[120px] overflow-hidden rounded-lg border border-primary/25'
              key={look.hero}>
              <HeroIcon
                className='h-36 w-full rounded-none [&_img]:object-cover [&_img]:object-top'
                hero={look.hero}
                variant='card'
              />
              <span className='absolute inset-x-0 bottom-0 flex flex-col bg-gradient-to-t from-background via-background/80 to-transparent px-2 pt-6 pb-1.5'>
                <span className='truncate font-semibold text-xs'>
                  {look.hero}
                </span>
                <span className='text-[10px] text-primary'>
                  {t("ritual.arsenal.skinCount", { count: look.skins })}
                </span>
              </span>
            </li>
          ))}
        </ol>
      )}
    </div>
  );
};
