import { useState } from "react";
import { useTranslation } from "react-i18next";
import { HeroIcon } from "@/components/heroes/hero-icon";
import { SkinModelPreview } from "@/components/wardrobe/skin-look-preview";
import { WardrobeLookImage } from "@/components/wardrobe/wardrobe-look-image";
import { useNSFWBlur } from "@/hooks/use-nsfw-blur";
import { usePersistedStore } from "@/lib/store";
import { cn } from "@/lib/utils";
import type { LocalMod } from "@/types/mods";

export interface ShowcaseLook {
  hero: string;
  worn: LocalMod | null;
}

/** One hero at a time, so a single model loads; pictures without 3D or for a blurred skin. */
const ShowcaseStage = ({ hero, worn }: ShowcaseLook) => {
  const { t } = useTranslation();
  const enabled3d = usePersistedStore((state) => state.foundry3dPreviewEnabled);
  const { shouldBlur, nsfwSettings } = useNSFWBlur(worn);
  const show3d = enabled3d && !(shouldBlur && !nsfwSettings.disableBlur);

  return (
    <div className='relative flex h-[440px] items-center justify-center overflow-hidden rounded-xl border border-primary/25 bg-gradient-to-b from-muted/40 to-background'>
      {show3d ? (
        <SkinModelPreview hero={hero} skin={worn} key={hero} />
      ) : (
        <WardrobeLookImage
          className='h-full w-auto'
          defaultArt='card'
          hero={hero}
          mod={worn}
        />
      )}
      <p className='absolute inset-x-0 bottom-0 bg-gradient-to-t from-background to-transparent px-5 pt-10 pb-4 text-sm'>
        <span className='font-semibold'>{hero}</span>
        <span className='text-muted-foreground'>
          {" · "}
          {worn?.name ?? t("skins.default")}
        </span>
      </p>
    </div>
  );
};

/** The heroes the player leans on, dressed as they are now. */
export const RitualShowcase = ({ looks }: { looks: ShowcaseLook[] }) => {
  const [selected, setSelected] = useState(0);
  const shown = looks[Math.min(selected, looks.length - 1)];
  if (!shown) return null;

  return (
    <div className='grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_auto]'>
      <ShowcaseStage {...shown} />
      <ul className='flex gap-2 lg:flex-col'>
        {looks.map((look, index) => (
          <li key={look.hero}>
            <button
              aria-pressed={look === shown}
              className={cn(
                "w-[72px] overflow-hidden rounded-lg border border-border/40 opacity-60 transition hover:opacity-100",
                look === shown &&
                  "border-primary opacity-100 ring-1 ring-primary",
              )}
              onClick={() => setSelected(index)}
              type='button'>
              <HeroIcon
                className='h-20 w-full rounded-none [&_img]:object-cover [&_img]:object-top'
                hero={look.hero}
                variant='card'
              />
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
};
