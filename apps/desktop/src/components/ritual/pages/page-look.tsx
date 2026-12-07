import { useTranslation } from "react-i18next";
import { WardrobeLookImage } from "@/components/wardrobe/wardrobe-look-image";
import type { RitualStory } from "@/lib/ritual/story";
import { RitualHeading } from "../ritual-figure";
import { Reveal } from "../ritual-motion";

const SHOWN = 4;

/** Guardian: the heroes with the most skins, in the one they wear now. Exports never show an NSFW skin. */
export const PageLook = ({ story }: { story: RitualStory }) => {
  const { t } = useTranslation();
  const looks = story.arsenal.looks.slice(0, SHOWN);
  return (
    <div className='flex flex-1 flex-col gap-5'>
      <RitualHeading>{t("ritual.look.title")}</RitualHeading>
      <ol className='grid min-h-0 flex-1 grid-cols-2 grid-rows-2 gap-2.5'>
        {looks.map((look, index) => {
          const worn = look.worn?.isNSFW ? null : look.worn;
          return (
            <Reveal
              as='li'
              className='relative min-h-0 overflow-hidden rounded-[3px] border border-[oklch(0.85_0.09_85/0.3)]'
              delay={350 + index * 160}
              key={look.hero}>
              <WardrobeLookImage
                className='h-full w-full object-cover object-top'
                defaultArt='card'
                hero={look.hero}
                mod={worn}
              />
              <span className='absolute inset-x-0 bottom-0 flex flex-col bg-gradient-to-t from-[oklch(0.12_0.01_70)] to-transparent px-2.5 pt-8 pb-2'>
                <span className='font-semibold text-[13px]'>{look.hero}</span>
                <span className='truncate text-[10px] text-primary'>
                  {worn?.name ?? t("skins.default")}
                </span>
              </span>
            </Reveal>
          );
        })}
      </ol>
    </div>
  );
};
