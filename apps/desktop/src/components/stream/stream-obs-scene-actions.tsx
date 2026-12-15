import { Button } from "@deadlock-mods/ui/components/button";
import { useTranslation } from "react-i18next";
import { useConfirm } from "@/components/providers/alert-dialog";
import { OBS_NOT_READY, ObsRequestError } from "@/lib/obs/obs-client";
import { OBS_SCENES, OBS_VERTICAL_SCENES } from "@/lib/obs/obs-scenes";
import {
  useReloadObsSources,
  useSetUpObsScenes,
} from "@/lib/stream-overlay/use-obs-scene-actions";
import { useRunningOverlay } from "@/lib/stream-overlay/use-running-overlay";
import { StreamObsSetupResult } from "./stream-obs-setup-result";

const DMM_SCENE_NAMES = [
  ...Object.values(OBS_SCENES),
  ...Object.values(OBS_VERTICAL_SCENES),
].join(", ");

export const StreamObsSceneActions = () => {
  const { t } = useTranslation();
  const confirm = useConfirm();
  const running = useRunningOverlay() !== null;
  const setUp = useSetUpObsScenes();
  const reload = useReloadObsSources();

  const rebuild = async () => {
    const confirmed = await confirm({
      title: t("streamOverlay.obs.rebuildTitle"),
      body: t("streamOverlay.obs.rebuildBody", { scenes: DMM_SCENE_NAMES }),
      actionButton: t("streamOverlay.obs.rebuildConfirm"),
      cancelButton: t("common.cancel"),
      tone: "destructive",
    });
    if (confirmed) setUp.mutate(true);
  };

  const notReady =
    setUp.error instanceof ObsRequestError &&
    setUp.error.status === OBS_NOT_READY;

  return (
    <div className='space-y-2'>
      <div className='flex flex-wrap gap-2'>
        <Button
          disabled={!running || setUp.isPending}
          isLoading={setUp.isPending && !setUp.variables}
          onClick={() => setUp.mutate(false)}>
          {t("streamOverlay.obs.setUp")}
        </Button>
        <Button
          disabled={!running || setUp.isPending}
          isLoading={setUp.isPending && setUp.variables}
          onClick={rebuild}
          variant='outline'>
          {t("streamOverlay.obs.rebuild")}
        </Button>
        <Button
          isLoading={reload.isPending}
          onClick={() => reload.mutate()}
          variant='ghost'>
          {t("streamOverlay.obs.reload")}
        </Button>
      </div>
      <p className='text-muted-foreground text-sm'>
        {running
          ? t("streamOverlay.obs.setUpHint")
          : t("streamOverlay.obs.needsOverlay")}
      </p>
      {setUp.data && <StreamObsSetupResult result={setUp.data} />}
      {setUp.isError && (
        <p className='text-destructive text-sm' role='status'>
          {notReady
            ? t("streamOverlay.obs.notReady")
            : t("streamOverlay.obs.setUpFailed")}
        </p>
      )}
    </div>
  );
};
