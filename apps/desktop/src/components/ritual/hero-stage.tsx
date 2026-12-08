import { type ReactNode, useContext } from "react";
import { useNSFWBlur } from "@/hooks/use-nsfw-blur";
import type { DeadlockHero } from "@/lib/deadlock-api";
import { heroPortrait, type RitualStory } from "@/lib/ritual/story";
import { SkinModelWarmup } from "@/components/wardrobe/skin-look-preview";
import { usePersistedStore } from "@/lib/store";
import { cn } from "@/lib/utils";
import { LookRenderWarmups } from "./look-render";
import {
  RitualClockContext,
  RitualFormatContext,
  RitualStatic,
} from "./ritual-motion";

/** The model only turns on its own, so clicks reach the story and turn the page. */
export const ModelLayer = ({
  visible,
  children,
}: {
  visible: boolean;
  children: ReactNode;
}) => (
  <div
    className={cn(
      "pointer-events-none absolute inset-0 transition-opacity duration-700",
      visible ? "opacity-100" : "opacity-0",
    )}>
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
  const tall = useContext(RitualFormatContext) === "tall";
  const portrait = heroPortrait(hero);
  if (!portrait) return null;
  return (
    <img
      alt=''
      className={cn(
        "absolute right-[10%] bottom-0 h-[380px] w-[280px] object-contain object-bottom",
        // Above the cut on a phone page: centred, fading out instead of ending on the card's edge.
        tall &&
          "right-auto left-[calc(50%-140px)] [mask-image:linear-gradient(to_bottom,black_65%,transparent)]",
        className,
      )}
      src={portrait}
    />
  );
};

/**
 * Whether the hero can be shown in 3D on this page: not in exports, not on a
 * phone page (its card portrait reads better there), not blurred NSFW.
 */
export const useHeroModel = (
  story: RitualStory,
  hero: DeadlockHero,
  active: boolean,
) => {
  const frozen = useContext(RitualStatic);
  // A filmed page is pictured frame by frame, which a live 3D model can't follow.
  const { filming } = useContext(RitualClockContext);
  const tall = useContext(RitualFormatContext) === "tall";
  const enabled3d = usePersistedStore((state) => state.foundry3dPreviewEnabled);
  const worn =
    story.arsenal.looks.find((look) => look.hero === hero.name)?.worn ?? null;
  const { shouldBlur, nsfwSettings } = useNSFWBlur(worn);
  return {
    worn,
    show3d:
      active &&
      !frozen &&
      !filming &&
      !tall &&
      enabled3d &&
      !(shouldBlur && !nsfwSettings.disableBlur),
  };
};

const HeroWarmup = ({
  story,
  hero,
}: {
  story: RitualStory;
  hero: DeadlockHero;
}) => {
  const { worn, show3d } = useHeroModel(story, hero, true);
  return show3d ? <SkinModelWarmup hero={hero.name} skin={worn} /> : null;
};

/**
 * Decodes the story's 3D heroes and renders its mirrors from the moment it
 * opens, and keeps them for its whole length: a model takes seconds to decode,
 * longer than a page waits.
 */
export const RitualWarmup = ({
  story,
  heroes,
}: {
  story: RitualStory;
  heroes: DeadlockHero[];
}) => (
  <>
    {heroes.map((hero) => (
      <HeroWarmup hero={hero} key={hero.id} story={story} />
    ))}
    <LookRenderWarmups story={story} />
  </>
);
