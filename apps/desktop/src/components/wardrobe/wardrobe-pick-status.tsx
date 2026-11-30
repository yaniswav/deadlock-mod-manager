import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  Loader2,
} from "@deadlock-mods/ui/icons";
import type { TFunction } from "i18next";
import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";
import type { PickStatus } from "@/lib/squads/wardrobe";
import { cn } from "@/lib/utils";

const ICONS = {
  preparing: <Loader2 className='h-3.5 w-3.5 animate-spin' />,
  ready: <CheckCircle2 className='h-3.5 w-3.5' />,
  inMatch: <Clock className='h-3.5 w-3.5' />,
  waitsForClose: <Clock className='h-3.5 w-3.5' />,
  refused: <AlertTriangle className='h-3.5 w-3.5' />,
  failed: <AlertTriangle className='h-3.5 w-3.5' />,
} satisfies Record<PickStatus["kind"], ReactNode>;

export const pickStatusText = (t: TFunction, status: PickStatus) =>
  status.kind === "refused"
    ? t(`squadStatus.events.hotSwapRefused.${status.reason}`)
    : t(`wardrobe.status.${status.kind}`);

/** Where a pick stands, and that it outlives the game session. */
export const WardrobePickStatus = ({ status }: { status: PickStatus }) => {
  const { t } = useTranslation();
  const text = pickStatusText(t, status);

  return (
    <div className='flex flex-col gap-0.5 text-xs'>
      <p
        className={cn(
          "flex items-center gap-1.5 font-medium",
          status.kind === "ready" && "text-primary",
          status.kind === "refused" && "text-amber-600 dark:text-amber-400",
          status.kind === "failed" && "text-destructive",
          (status.kind === "preparing" ||
            status.kind === "inMatch" ||
            status.kind === "waitsForClose") &&
            "text-foreground/80",
        )}>
        <span className='shrink-0'>{ICONS[status.kind]}</span>
        {text}
      </p>
      <p className='pl-5 text-muted-foreground'>{t("wardrobe.status.keeps")}</p>
    </div>
  );
};
