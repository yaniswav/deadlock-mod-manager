import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { useNSFWBlur } from "@/hooks/use-nsfw-blur";
import { usePersistedStore } from "@/lib/store";
import type { WardrobeSkin } from "@/lib/squads/wardrobe";
import type { WardrobeLook } from "@/lib/squads/wardrobe.types";
import { SkinModelPreview } from "./skin-look-preview";
import { WardrobeStageLook } from "./wardrobe-stage-look";

const lookOf = (mod: WardrobeSkin | null): WardrobeLook => ({
  key: mod?.remoteId ?? "default",
  mod,
});

interface WardrobeStageProps {
  hero: string;
  /** What the hero wears from the next match. */
  selected: WardrobeSkin | null;
  /** Who sees the look, over the bottom of the preview. */
  caption: ReactNode;
  /** A skin the pointer rests on, shown in place of the pick. */
  previewed: { skin: WardrobeSkin | null } | null;
}

/** The large preview of the hero's look. */
export const WardrobeStage = ({
  hero,
  selected,
  caption,
  previewed,
}: WardrobeStageProps) => {
  const { t } = useTranslation();
  const { shouldBlur: blurred, nsfwSettings } = useNSFWBlur(
    previewed?.skin ?? null,
  );
  const shouldBlur = blurred && !nsfwSettings.disableBlur;
  // A blurred skin stays behind its blur: the model would show it uncovered.
  const show3d =
    usePersistedStore((state) => state.foundry3dPreviewEnabled) &&
    previewed !== null &&
    !shouldBlur;

  return (
    <section
      aria-label={hero}
      className='relative h-[400px] w-full shrink-0 md:sticky md:top-0 overflow-hidden rounded-[14px] bg-muted shadow-[0_18px_40px_-20px_rgb(0_0_0/0.8)] md:w-[min(520px,48%)]'>
      {show3d ? (
        <div className='absolute inset-0 flex items-center justify-center bg-gradient-to-b from-muted/40 to-background'>
          <SkinModelPreview hero={hero} skin={previewed?.skin ?? null} />
        </div>
      ) : (
        <>
          <WardrobeStageLook
            hero={hero}
            key={hero}
            look={lookOf(previewed ? previewed.skin : selected)}
          />
          <div className='absolute inset-x-0 bottom-0 bg-[linear-gradient(180deg,rgb(11_10_9/0)_0%,rgb(11_10_9/0.95)_60%)] px-[18px] pt-10 pb-4'>
            {previewed ? (
              <p className='font-semibold text-sm'>
                <span className='text-muted-foreground'>
                  {t("wardrobe.previewing")}
                </span>{" "}
                {previewed.skin?.name ?? t("skins.default")}
              </p>
            ) : (
              caption
            )}
          </div>
        </>
      )}
    </section>
  );
};
