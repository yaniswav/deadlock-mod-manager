import { useTranslation } from "react-i18next";
import { WardrobeLookImage } from "@/components/wardrobe/wardrobe-look-image";
import { type RitualStory, shownLooks } from "@/lib/ritual/story";
import { cn } from "@/lib/utils";
import { LookRender } from "../look-render";
import { RitualHeading } from "../ritual-figure";
import { Beat, type RitualVars, stagger } from "../ritual-motion";

const CURTAINS_FROM_MS = 300;
const CURTAIN_MS = 800;
// The plate lands as the curtain settles, not as it starts.
const PLATE_AT = CURTAIN_MS * 0.7;

const CURTAIN =
  "ritual-look-curtain absolute inset-y-0 w-1/2 bg-[repeating-linear-gradient(90deg,oklch(0.2_0.06_255)_0_6px,oklch(0.28_0.08_255)_6px_14px,oklch(0.22_0.06_255)_14px_18px)]";
const ARCH = "rounded-t-[999px]";

/**
 * Guardian: the heroes with the most skins, each in a dressing-room mirror
 * wearing the skin they have on now; the most dressed one stands tallest.
 * Exports never show an NSFW skin.
 */
export const PageLook = ({ story }: { story: RitualStory }) => {
  const { t } = useTranslation();
  const looks = shownLooks(story);
  return (
    <div className='flex flex-1 flex-col gap-4'>
      <RitualHeading>{t("ritual.look.title")}</RitualHeading>
      <ol className='flex min-h-0 flex-1 items-end justify-center gap-4'>
        {looks.map((look, index) => {
          const worn = look.worn?.isNSFW ? null : look.worn;
          const opens = stagger(index, CURTAINS_FROM_MS);
          const opening: RitualVars = { "--d": `${opens}ms` };
          const lead = index === 0;
          return (
            <li
              className={cn(
                "flex min-h-0 flex-col items-center gap-2",
                lead
                  ? "h-full max-w-[300px] flex-[1.35]"
                  : "h-[88%] max-w-[220px] flex-1",
              )}
              key={look.hero}>
              <div
                className={cn(
                  "relative min-h-0 w-full flex-1 border-2 border-[oklch(0.78_0.1_82/0.8)] p-1.5",
                  ARCH,
                )}>
                <div
                  className={cn(
                    "relative h-full w-full overflow-hidden border border-[oklch(0.78_0.1_82/0.35)]",
                    ARCH,
                  )}>
                  <div
                    className='ritual-look-unveil relative h-full w-full'
                    style={opening}>
                    {/* GameBanana covers are landscape collages; the hero's card frames every mirror. */}
                    <WardrobeLookImage
                      className='h-full w-full'
                      defaultArt='card'
                      hero={look.hero}
                      mod={null}
                    />
                    <LookRender look={look} />
                  </div>
                  <span
                    aria-hidden
                    className='absolute inset-0 bg-[oklch(0.3_0.08_250)] opacity-25 mix-blend-color'
                  />
                  <span
                    aria-hidden
                    className='absolute inset-0 shadow-[inset_0_0_40px_12px_oklch(0.12_0.03_250/0.85)]'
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
                </div>
              </div>
              <Beat
                as='span'
                className='flex w-full flex-col items-center text-center'
                delay={opens + PLATE_AT}
                role='pop'>
                <span
                  className={cn(
                    "font-bold font-primary leading-none",
                    lead ? "text-[24px]" : "text-[18px]",
                  )}>
                  {look.hero}
                </span>
                <span
                  className={cn(
                    "mt-1 line-clamp-2 min-h-[2lh] max-w-full text-[11px] leading-tight",
                    worn ? "text-primary" : "text-[oklch(0.85_0.03_85/0.55)]",
                  )}>
                  {worn?.name ??
                    t(look.worn ? "ritual.look.private" : "ritual.look.base")}
                </span>
                <span className='mt-0.5 font-mono text-[9px] text-[oklch(0.85_0.03_85/0.5)] uppercase tracking-[0.2em]'>
                  {t("ritual.look.skins", { count: look.skins })}
                </span>
              </Beat>
            </li>
          );
        })}
      </ol>
    </div>
  );
};
