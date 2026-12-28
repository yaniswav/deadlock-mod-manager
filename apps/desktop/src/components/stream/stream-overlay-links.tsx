import { Button } from "@deadlock-mods/ui/components/button";
import { CopyIcon } from "@phosphor-icons/react";
import { useTranslation } from "react-i18next";
import { usePersistedStore } from "@/lib/store";
import { overlayUrl } from "@/lib/stream-overlay/overlay-url";
import { useCopyOverlayLink } from "@/lib/stream-overlay/use-copy-overlay-link";
import { useOverlayPages } from "@/lib/stream-overlay/use-overlay-listeners";
import { useRunningOverlay } from "@/lib/stream-overlay/use-running-overlay";
import { StreamOverlayNotRunning } from "./stream-overlay-not-running";
import { StreamSetupPart } from "./stream-setup-part";

/** Copy buttons only: the links carry the token, so they never show on screen. */
export const StreamOverlayLinks = () => {
  const { t } = useTranslation();
  const scenes = usePersistedStore(
    (state) => state.streamOverlayWidgets.scenes,
  );
  const copy = useCopyOverlayLink();
  const running = useRunningOverlay();
  const pages = useOverlayPages(running !== null);

  return (
    <StreamSetupPart
      description={t("streamOverlay.links.description")}
      title={t("streamOverlay.links.title")}>
      {!running ? (
        <StreamOverlayNotRunning />
      ) : (
        <>
          {!running.status.preferredPort && (
            <p className='text-amber-500 text-sm'>
              {t("streamOverlay.links.portWarning", {
                port: running.status.port,
              })}
            </p>
          )}
          {pages !== undefined && (
            <p className='text-sm' role='status'>
              {t(
                pages > 0
                  ? "streamOverlay.links.pageOpen"
                  : "streamOverlay.links.noPage",
              )}
            </p>
          )}
          <div className='flex flex-wrap gap-2'>
            <Button
              disabled={copy.isPending}
              icon={<CopyIcon className='size-4' />}
              onClick={() =>
                copy.mutate(
                  overlayUrl(running.status.port, running.token, "horizontal", {
                    scenes,
                  }),
                )
              }
              variant='outline'>
              {t("streamOverlay.links.copyHorizontal")}
            </Button>
            <Button
              disabled={copy.isPending}
              icon={<CopyIcon className='size-4' />}
              onClick={() =>
                copy.mutate(
                  overlayUrl(running.status.port, running.token, "vertical", {
                    scenes,
                  }),
                )
              }
              variant='outline'>
              {t("streamOverlay.links.copyVertical")}
            </Button>
          </div>
        </>
      )}
    </StreamSetupPart>
  );
};
