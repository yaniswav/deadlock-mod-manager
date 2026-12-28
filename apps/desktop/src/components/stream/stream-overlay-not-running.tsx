import { useTranslation } from "react-i18next";
import { usePersistedStore } from "@/lib/store";
import { useOverlayStartFailed } from "@/lib/stream-overlay/use-overlay-server";

/** Why there is no link yet: the overlay is off, starting or could not start. */
export const StreamOverlayNotRunning = () => {
  const { t } = useTranslation();
  const enabled = usePersistedStore((state) => state.streamOverlayEnabled);
  const startFailed = useOverlayStartFailed((state) => state.failed);

  if (!enabled)
    return (
      <p className='text-muted-foreground text-sm'>
        {t("streamOverlay.links.off")}
      </p>
    );
  if (startFailed)
    return (
      <p className='text-signal-poor text-sm'>
        {t("streamOverlay.startFailed")}
      </p>
    );
  return (
    <div className='space-y-1 text-muted-foreground'>
      <p className='text-sm'>{t("streamOverlay.links.starting")}</p>
      <p className='text-xs'>{t("streamOverlay.links.startingHint")}</p>
    </div>
  );
};
