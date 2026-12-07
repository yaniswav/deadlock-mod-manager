import { useTranslation } from "react-i18next";
import { WardrobeLookImage } from "@/components/wardrobe/wardrobe-look-image";
import type { RitualStory } from "@/lib/ritual/story";
import { RitualHeading } from "../ritual-figure";
import { Beat, type RitualVars, stagger } from "../ritual-motion";

const SHOWN = 4;
const CURTAINS_FROM_MS = 300;
const CURTAIN_MS = 800;
// The plate lands as the curtain settles, not as it starts.
const PLATE_AT = CURTAIN_MS * 0.7;

const CURTAIN =
  "ritual-look-curtain absolute inset-y-0 w-1/2 bg-[repeating-linear-gradient(90deg,oklch(0.2_0.06_255)_0_6px,oklch(0.28_0.08_255)_6px_14px,oklch(0.22_0.06_255)_14px_18px)]";

/** Guardian: the heroes with the most skins, in the one they wear now. Exports never show an NSFW skin. */
export const PageLook = ({ story }: { story: RitualStory }) => {
  const { t } = useTranslation();
  const looks = story.arsenal.looks.slice(0, SHOWN);
  return (
    <div className='flex flex-1 flex-col gap-5'>
      <RitualHeading>{t("ritual.look.title")}</RitualHeading>
      <ol className='grid min-h-0 flex-1 grid-cols-4 gap-2.5'>
        {looks.map((look, index) => {
          const worn = look.worn?.isNSFW ? null : look.worn;
          const opens = stagger(index, CURTAINS_FROM_MS);
          const opening: RitualVars = { "--d": `${opens}ms` };
          return (
            <li
              className='relative min-h-0 overflow-hidden rounded-[3px] border border-[oklch(0.85_0.09_85/0.3)]'
              key={look.hero}>
              <div className='ritual-look-unveil h-full w-full' style={opening}>
                <WardrobeLookImage
                  className='h-full w-full object-cover object-top'
                  defaultArt='card'
                  hero={look.hero}
                  mod={worn}
                />
              </div>
              <span
                aria-hidden
                className='absolute inset-x-0 bottom-0 h-24 bg-gradient-to-t from-[oklch(0.12_0.01_70)] to-transparent'
              />
              <span
                aria-hidden
                className={`${CURTAIN} left-0 -translate-x-full border-r-2 border-r-[oklch(0.78_0.1_82)]`}
                style={opening}
              />
              <span
                aria-hidden
                className={`${CURTAIN} right-0 translate-x-full border-l-2 border-l-[oklch(0.78_0.1_82)]`}
                style={opening}
              />
              <Beat
                as='span'
                className='absolute inset-x-2 bottom-2 flex flex-col items-center rounded-[2px] border border-[oklch(0.78_0.1_82/0.6)] bg-[oklch(0.13_0.02_250/0.9)] px-2 py-1.5'
                delay={opens + PLATE_AT}
                role='pop'>
                <span className='font-semibold text-[13px]'>{look.hero}</span>
                <span className='max-w-full truncate text-[10px] text-primary'>
                  {worn?.name ?? t("skins.default")}
                </span>
              </Beat>
            </li>
          );
        })}
      </ol>
    </div>
  );
};
