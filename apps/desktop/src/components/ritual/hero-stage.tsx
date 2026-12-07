import { type ReactNode, useContext, useState } from "react";
import { SkinModelPreview } from "@/components/wardrobe/skin-look-preview";
import { useNSFWBlur } from "@/hooks/use-nsfw-blur";
import type { DeadlockHero } from "@/lib/deadlock-api";
import { heroPortrait, type RitualStory } from "@/lib/ritual/story";
import { usePersistedStore } from "@/lib/store";
import { cn } from "@/lib/utils";
import { RitualStatic } from "./ritual-motion";

const stop = (event: { stopPropagation: () => void }) =>
  event.stopPropagation();

/** Turning the model must not turn the story's page. */
export const ModelLayer = ({
  visible,
  children,
}: {
  visible: boolean;
  children: ReactNode;
}) => (
  <div
    className={cn(
      "absolute inset-0 transition-opacity duration-700",
      visible ? "opacity-100" : "opacity-0",
    )}
    onClick={stop}
    onKeyDown={stop}
    onPointerDown={stop}
    role='presentation'>
    {children}
  </div>
);

/** The card portrait at its own size, anchored to the bottom of the art. */
export const HeroPortrait = ({
  hero,
  className,
}: {
  hero: DeadlockHero;
  className?: string;
}) => {
  const portrait = heroPortrait(hero);
  if (!portrait) return null;
  return (
    <img
      alt=''
      className={cn(
        "absolute right-[10%] bottom-0 h-[380px] w-[280px] object-contain object-bottom",
        className,
      )}
      src={portrait}
    />
  );
};

/** Whether the hero can be shown in 3D on this page: not in exports, not blurred NSFW. */
export const useHeroModel = (
  story: RitualStory,
  hero: DeadlockHero,
  active: boolean,
) => {
  const frozen = useContext(RitualStatic);
  const enabled3d = usePersistedStore((state) => state.foundry3dPreviewEnabled);
  const worn =
    story.arsenal.looks.find((look) => look.hero === hero.name)?.worn ?? null;
  const { shouldBlur, nsfwSettings } = useNSFWBlur(worn);
  return {
    worn,
    show3d:
      active &&
      !frozen &&
      enabled3d &&
      !(shouldBlur && !nsfwSettings.disableBlur),
  };
};

/** The hero as dressed now, turning in 3D once loaded; the portrait stands in until then and in exports. */
export const HeroStage = ({
  story,
  hero,
  active,
}: {
  story: RitualStory;
  hero: DeadlockHero;
  active: boolean;
}) => {
  const { worn, show3d } = useHeroModel(story, hero, active);
  const [ready, setReady] = useState(false);
  return (
    <>
      <HeroPortrait
        className={cn(
          "transition-opacity duration-700",
          show3d && ready && "opacity-0",
        )}
        hero={hero}
      />
      {show3d && (
        <ModelLayer visible={ready}>
          <SkinModelPreview
            hero={hero.name}
            onReadyChange={setReady}
            skin={worn}
            stage
          />
        </ModelLayer>
      )}
    </>
  );
};
