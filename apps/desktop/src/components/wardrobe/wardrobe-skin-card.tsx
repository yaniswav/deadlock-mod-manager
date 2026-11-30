import { Check, Clock } from "@deadlock-mods/ui/icons";
import { useTranslation } from "react-i18next";
import { NSFWBlur } from "@/components/mod-browsing/nsfw-blur";
import { DefaultSkinCard } from "@/components/skins/default-skin-card";
import {
  type SkinCardLook,
  SkinCardShell,
  type SkinCardState,
} from "@/components/skins/skin-card-shell";
import { useNSFWBlur } from "@/hooks/use-nsfw-blur";
import { getModCoverImage } from "@/lib/mods/mod-images";
import type { WardrobeCard, WardrobeSkin } from "@/lib/squads/wardrobe";
import { cn } from "@/lib/utils";

const MEDIA = "h-40";

const CardBadge = ({ card }: { card: WardrobeCard }) => {
  const { t } = useTranslation();
  if (card.next) {
    return (
      <span className='absolute top-2 left-2 z-10 flex h-[22px] items-center gap-1 rounded-md bg-primary px-2 font-semibold text-[11px] text-primary-foreground motion-safe:fade-in motion-safe:zoom-in-90 motion-safe:animate-in'>
        <Clock className='h-3 w-3' strokeWidth={3} />
        {t("wardrobe.next")}
      </span>
    );
  }
  if (!card.now) return null;
  return (
    <span
      className={cn(
        "absolute top-2 left-2 z-10 flex h-[22px] items-center gap-1 rounded-md px-2 font-semibold text-[11px]",
        card.selected
          ? "bg-primary text-primary-foreground"
          : "bg-background/85 text-foreground",
      )}>
      <Check className='h-3 w-3' strokeWidth={3} />
      {t("wardrobe.now")}
    </span>
  );
};

interface WardrobeSkinCardProps {
  hero: string;
  /** Null is the default look. */
  mod: WardrobeSkin | null;
  card: WardrobeCard;
  onPick: () => void;
}

type CardProps = SkinCardState & SkinCardLook & { onWear: () => void };

export const WardrobeSkinCard = ({
  hero,
  mod,
  card,
  onPick,
}: WardrobeSkinCardProps) => {
  const state: CardProps = {
    mode: "wear",
    isEquipped: card.selected,
    inPool: false,
    canPool: false,
    disabled: card.availability !== "ready",
    // Picking the worn skin again still counts: it keeps a friend's skin off.
    onWear: onPick,
    badge: <CardBadge card={card} />,
    mediaClassName: MEDIA,
  };
  return mod ? (
    <OwnSkinCard {...state} availability={card.availability} mod={mod} />
  ) : (
    <DefaultSkinCard {...state} hero={hero} />
  );
};

type OwnSkinCardProps = CardProps & {
  mod: WardrobeSkin;
  availability: WardrobeCard["availability"];
};

const OwnSkinCard = ({ mod, availability, ...state }: OwnSkinCardProps) => {
  const { t } = useTranslation();
  const { shouldBlur, handleNSFWToggle, nsfwSettings } = useNSFWBlur(mod);
  const coverImage = getModCoverImage(mod);

  return (
    <SkinCardShell
      {...state}
      media={
        coverImage ? (
          <NSFWBlur
            blurStrength={nsfwSettings.blurStrength}
            className='h-full w-full overflow-hidden'
            disableBlur={nsfwSettings.disableBlur}
            isNSFW={shouldBlur}
            onToggleVisibility={handleNSFWToggle}>
            <img
              alt={mod.name}
              className={cn(
                MEDIA,
                "w-full object-cover transition-transform duration-500 ease-dmm-smooth motion-safe:group-hover/skin:scale-[1.04]",
              )}
              decoding='async'
              loading='lazy'
              src={coverImage}
            />
          </NSFWBlur>
        ) : (
          <div className='flex h-full w-full items-center justify-center text-muted-foreground text-sm'>
            {t("mods.noPreviewAvailable")}
          </div>
        )
      }>
      <div className='min-w-0 flex-1'>
        <div className='truncate font-medium text-sm'>{mod.name}</div>
        <div
          className={cn(
            "text-xs",
            availability === "unavailable"
              ? "line-clamp-2 text-amber-600 dark:text-amber-400"
              : "truncate text-muted-foreground",
          )}>
          {availability === "unavailable"
            ? t("wardrobe.unavailable")
            : availability === "checking"
              ? t("wardrobe.checking")
              : mod.author}
        </div>
      </div>
    </SkinCardShell>
  );
};
