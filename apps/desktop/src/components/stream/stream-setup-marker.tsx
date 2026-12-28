import { CheckIcon } from "@phosphor-icons/react";
import { useTranslation } from "react-i18next";
import { cn } from "@/lib/utils";

type StreamSetupMarkerProps = { step: number; done: boolean; open: boolean };

export const StreamSetupMarker = ({
  step,
  done,
  open,
}: StreamSetupMarkerProps) => {
  const { t } = useTranslation();
  return (
    <span
      className={cn(
        "grid size-7 shrink-0 place-items-center rounded-full border font-semibold text-sm",
        done
          ? "border-signal-good text-signal-good"
          : open
            ? "border-primary bg-primary text-primary-foreground"
            : "text-muted-foreground",
      )}>
      {done ? (
        <CheckIcon
          aria-label={t("streamOverlay.setup.done")}
          className='size-4'
          role='img'
          weight='bold'
        />
      ) : (
        step
      )}
    </span>
  );
};
