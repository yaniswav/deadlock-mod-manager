import { useContext, useState } from "react";
import { useTranslation } from "react-i18next";
import { HeroIcon } from "@/components/heroes/hero-icon";
import { SkinModelPreview } from "@/components/wardrobe/skin-look-preview";
import { WardrobeLookImage } from "@/components/wardrobe/wardrobe-look-image";
import { useNSFWBlur } from "@/hooks/use-nsfw-blur";
import type { RitualStory } from "@/lib/ritual/story";
import { usePersistedStore } from "@/lib/store";
import { cn } from "@/lib/utils";
import { RitualHeading } from "../ritual-figure";
import { RitualStatic } from "../ritual-motion";

const stop = (event: { stopPropagation: () => void }) =>
  event.stopPropagation();

/** Shrines: the mains as they are dressed now, in 3D while the page is open. Exports show a still, never an NSFW skin. */
export const PageShowcase = ({
  story,
  active,
}: {
  story: RitualStory;
  active: boolean;
}) => {
  const { t } = useTranslation();
  const frozen = useContext(RitualStatic);
  const [selected, setSelected] = useState(0);
  const [inspecting, setInspecting] = useState(false);
  const enabled3d = usePersistedStore((state) => state.foundry3dPreviewEnabled);
  const shown = story.showcase[Math.min(selected, story.showcase.length - 1)];
  const worn = frozen && shown?.worn?.isNSFW ? null : (shown?.worn ?? null);
  const { shouldBlur, nsfwSettings } = useNSFWBlur(worn);
  if (!shown) return null;
  const can3d =
    active &&
    !frozen &&
    enabled3d &&
    !(shouldBlur && !nsfwSettings.disableBlur);
  const show3d = can3d && inspecting;

  return (
    <div className='flex flex-1 flex-col gap-3'>
      <RitualHeading>{t("ritual.showcase.title")}</RitualHeading>
      {/* Turning the model or picking a hero must not turn the page. */}
      <div
        className='relative min-h-0 flex-1 overflow-hidden rounded-[3px]'
        onClick={stop}
        onKeyDown={stop}
        onPointerDown={stop}
        role='presentation'>
        {show3d ? (
          <SkinModelPreview hero={shown.hero} key={shown.hero} skin={worn} />
        ) : (
          <WardrobeLookImage
            className='ritual-drift h-full w-full object-cover object-top'
            defaultArt='card'
            hero={shown.hero}
            key={shown.hero}
            mod={worn}
          />
        )}
        {can3d && (
          <button
            className='absolute right-2 bottom-2 rounded-[3px] border border-primary/60 bg-[oklch(0.15_0.01_70/0.8)] px-2.5 py-1 font-semibold text-[11px] text-primary transition-colors hover:bg-primary hover:text-primary-foreground'
            onClick={() => setInspecting((open) => !open)}
            type='button'>
            {t(inspecting ? "ritual.showcase.picture" : "ritual.showcase.turn")}
          </button>
        )}
      </div>
      <p className='font-primary text-[22px] leading-none'>
        {shown.hero}
        <span className='ml-2 font-sans text-[12px] text-primary'>
          {worn?.name ?? t("skins.default")}
        </span>
      </p>
      {!frozen && story.showcase.length > 1 && (
        <div
          className='flex gap-1.5'
          onClick={stop}
          onKeyDown={stop}
          onPointerDown={stop}
          role='presentation'>
          {story.showcase.map((look, index) => (
            <button
              aria-label={look.hero}
              aria-pressed={look === shown}
              className={cn(
                "overflow-hidden rounded-[3px] border border-transparent opacity-55 transition-opacity hover:opacity-100",
                look === shown && "border-primary opacity-100",
              )}
              key={look.hero}
              onClick={() => setSelected(index)}
              type='button'>
              <HeroIcon className='h-9 w-9 rounded-none' hero={look.hero} />
            </button>
          ))}
        </div>
      )}
    </div>
  );
};
