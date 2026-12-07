import { ClockIcon, TShirtIcon, UsersThreeIcon } from "@phosphor-icons/react";
import { useTranslation } from "react-i18next";
import type {
  PickTiming,
  WardrobeCard,
  WardrobeMode,
} from "@/lib/squads/wardrobe";
import { cn } from "@/lib/utils";

const BADGE_KEYS = {
  nextMatch: "wardrobe.next",
  hideout: "wardrobe.inHideout",
  close: "wardrobe.atClose",
  later: "wardrobe.nextLater",
} satisfies Record<PickTiming, string>;

/** Wearing, waiting for the next match, or the way to wear it. */
export const WardrobeOptionState = ({
  card,
  mode,
  timing,
}: {
  card: WardrobeCard;
  mode: WardrobeMode;
  timing: PickTiming;
}) => {
  const { t } = useTranslation();
  // With the game closed a pick goes on right away, so nothing waits.
  if (card.next && mode !== "now") {
    return (
      <span
        className={cn(
          "flex shrink-0 items-center gap-[5px] rounded-full px-[9px] py-1 font-bold text-[11px] motion-safe:fade-in motion-safe:zoom-in-90 motion-safe:animate-in",
          timing === "close"
            ? "bg-amber-500 text-black"
            : "bg-primary text-primary-foreground",
        )}>
        <ClockIcon aria-hidden className='size-3' weight='bold' />
        {t(BADGE_KEYS[timing])}
      </span>
    );
  }
  if (card.selected) {
    return (
      <span className='flex shrink-0 items-center gap-[5px] rounded-full bg-primary px-[9px] py-1 font-bold text-[11px] text-primary-foreground leading-[14px]'>
        <UsersThreeIcon aria-hidden className='size-3' weight='bold' />
        {t("squads.heroes.wardrobe.wearing")}
      </span>
    );
  }
  return (
    <span
      aria-hidden
      className='flex h-[33px] shrink-0 items-center gap-2 rounded-lg border border-input bg-background px-[13px] font-semibold text-[13px] leading-[17px] shadow-sm transition-colors group-hover/option:border-foreground/25 group-hover/option:bg-foreground/5 group-aria-disabled/option:opacity-50'>
      <TShirtIcon className='size-4' />
      {t("squads.heroes.wardrobe.wear")}
    </span>
  );
};
