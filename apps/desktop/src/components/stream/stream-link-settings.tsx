import { Button } from "@deadlock-mods/ui/components/button";
import { toast } from "@deadlock-mods/ui/components/sonner";
import { ArrowsClockwiseIcon } from "@phosphor-icons/react";
import { useTranslation } from "react-i18next";
import { useConfirm } from "@/components/providers/alert-dialog";
import { usePersistedStore } from "@/lib/store";
import { useRunningOverlay } from "@/lib/stream-overlay/use-running-overlay";
import { StreamOverlayNotRunning } from "./stream-overlay-not-running";

export const StreamLinkSettings = () => {
  const { t } = useTranslation();
  const confirm = useConfirm();
  const running = useRunningOverlay();
  const regenerate = usePersistedStore(
    (state) => state.regenerateStreamOverlayToken,
  );

  const makeNewLinks = async () => {
    const confirmed = await confirm({
      title: t("streamOverlay.links.regenerateTitle"),
      body: t("streamOverlay.links.regenerateBody"),
      actionButton: t("streamOverlay.links.regenerate"),
      cancelButton: t("common.cancel"),
      tone: "destructive",
    });
    if (!confirmed) return;
    regenerate();
    toast.info(t("streamOverlay.links.regenerated"));
  };

  if (!running) return <StreamOverlayNotRunning />;
  return (
    <div className='space-y-3'>
      <p className='text-muted-foreground text-sm'>
        {t("streamOverlay.links.running", { port: running.status.port })}
      </p>
      <Button
        icon={<ArrowsClockwiseIcon className='size-4' />}
        onClick={makeNewLinks}
        variant='outline'>
        {t("streamOverlay.links.regenerate")}
      </Button>
    </div>
  );
};
