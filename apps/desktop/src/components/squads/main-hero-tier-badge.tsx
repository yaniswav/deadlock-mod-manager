import { CrownSimpleIcon, StarIcon } from "@phosphor-icons/react";
import { useTranslation } from "react-i18next";
import type { MainHeroPriority } from "@/lib/squads/main-priorities";
import { cn } from "@/lib/utils";

type MainHeroTierBadgeProps = {
  tier: MainHeroPriority;
  /** Shows only the icon, for cards too narrow for the label; the label stays for screen readers. */
  compact?: boolean;
  className?: string;
};

export const MainHeroTierBadge = ({
  tier,
  compact = false,
  className,
}: MainHeroTierBadgeProps) => {
  const { t } = useTranslation();
  const Icon = tier === "top" ? CrownSimpleIcon : StarIcon;
  const label = t(`squads.advanced.tier.${tier}`);

  return (
    <span
      className={cn(
        "inline-flex items-center gap-0.5 whitespace-nowrap rounded-sm px-1 py-px font-bold text-[10px] uppercase leading-tight tracking-wide [text-shadow:none]",
        tier === "top"
          ? "bg-primary text-primary-foreground"
          : "border border-primary/60 bg-background/85 text-primary",
        compact && "p-0.5",
        className,
      )}
      title={compact ? label : undefined}>
      <Icon
        aria-hidden
        className={cn("shrink-0", compact ? "size-3.5" : "size-2.5")}
        weight='fill'
      />
      <span className={cn(compact && "sr-only")}>{label}</span>
    </span>
  );
};
