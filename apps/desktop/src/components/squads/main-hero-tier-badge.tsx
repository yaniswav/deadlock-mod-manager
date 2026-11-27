import { useTranslation } from "react-i18next";
import type { MainHeroPriority } from "@/lib/squads/main-priorities";
import { cn } from "@/lib/utils";

type MainHeroTierBadgeProps = {
  tier: MainHeroPriority;
  className?: string;
};

export const MainHeroTierBadge = ({
  tier,
  className,
}: MainHeroTierBadgeProps) => {
  const { t } = useTranslation();

  return (
    <span
      className={cn(
        "whitespace-nowrap rounded-sm px-1 py-px font-bold text-[10px] uppercase leading-tight tracking-wide [text-shadow:none]",
        tier === "top"
          ? "bg-primary text-primary-foreground"
          : "border border-primary/60 bg-background/80 text-primary",
        className,
      )}>
      {t(`squads.advanced.tier.${tier}`)}
    </span>
  );
};
