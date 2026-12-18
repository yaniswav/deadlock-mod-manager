import { Button } from "@deadlock-mods/ui/components/button";
import { toast } from "@deadlock-mods/ui/components/sonner";
import { useTranslation } from "react-i18next";
import { useConfirm } from "@/components/providers/alert-dialog";
import { createLogger } from "@/lib/logger";
import { OBS_NOT_READY, ObsRequestError } from "@/lib/obs/obs-client";
import {
  type ObsArrangePlan,
  ObsBusyError,
  ObsRebuildIncompleteError,
} from "@/lib/obs/obs-scenes";
import {
  arrangeErrorKey,
  arrangeSkipped,
  planObsAddScenes,
  planObsArrangeWidgets,
  planObsScenes,
  useArrangeObsWidgets,
  useReloadObsSources,
  useSetUpObsScenes,
  useUpdateObsLinks,
} from "@/lib/stream-overlay/use-obs-scene-actions";
import { useObsSceneBusy } from "@/lib/stream-overlay/use-obs-connection";
import { useRunningOverlay } from "@/lib/stream-overlay/use-running-overlay";
import { StreamObsSetupResult } from "./stream-obs-setup-result";

const logger = createLogger("stream-overlay");

const listOf = (scenes: readonly string[]) => scenes.join(", ");

type StreamObsSceneActionsProps = { connected: boolean };

/** Stays mounted without a connection, so a set-up that lost OBS still says what went wrong. */
export const StreamObsSceneActions = ({
  connected,
}: StreamObsSceneActionsProps) => {
  const { t } = useTranslation();
  const confirm = useConfirm();
  const running = useRunningOverlay() !== null;
  const setUp = useSetUpObsScenes();
  const reload = useReloadObsSources();
  const links = useUpdateObsLinks();
  const arrange = useArrangeObsWidgets();
  // One OBS action at a time: each reads the scenes the others change.
  const busy = useObsSceneBusy();

  const readPlan = async <T,>(read: () => Promise<T>) => {
    try {
      return await read();
    } catch (error) {
      logger.withError(error).warn("Could not read the OBS scenes");
      toast.error(t("streamOverlay.obs.setUpFailed"));
      return null;
    }
  };

  const add = async () => {
    const plan = await readPlan(planObsAddScenes);
    if (!plan) return;
    const lines = [
      plan.create.length > 0
        ? t("streamOverlay.obs.planCreate", { scenes: listOf(plan.create) })
        : t("streamOverlay.obs.planNothing"),
    ];
    if (plan.keep.length > 0)
      lines.push(
        t("streamOverlay.obs.planKeep", { scenes: listOf(plan.keep) }),
      );
    lines.push(t("streamOverlay.obs.planSafe"));
    const confirmed = await confirm({
      title: t("streamOverlay.obs.planTitle"),
      body: lines.join(" "),
      actionButton: t("streamOverlay.obs.planConfirm"),
      cancelButton: t("common.cancel"),
    });
    if (confirmed) setUp.mutate([]);
  };

  const rebuild = async () => {
    const plan = await readPlan(planObsScenes);
    if (!plan) return;
    const kept =
      plan.keep.length > 0
        ? ` ${t("streamOverlay.obs.rebuildKeep", { scenes: listOf(plan.keep) })}`
        : "";
    if (plan.rebuild.length === 0) {
      toast.info(`${t("streamOverlay.obs.rebuildNothing")}${kept}`);
      return;
    }
    const confirmed = await confirm({
      title: t("streamOverlay.obs.rebuildTitle"),
      body: `${t("streamOverlay.obs.rebuildBody", { scenes: listOf(plan.rebuild) })}${kept}`,
      actionButton: t("streamOverlay.obs.rebuildConfirm"),
      cancelButton: t("common.cancel"),
      tone: "destructive",
    });
    if (confirmed) setUp.mutate(plan.rebuild);
  };

  const arrangeWidgets = async () => {
    let plan: ObsArrangePlan;
    try {
      plan = await planObsArrangeWidgets();
    } catch (error) {
      logger.withError(error).warn("Could not read the TikTok landscape scene");
      toast.error(t(arrangeErrorKey(error instanceof Error ? error : null)));
      return;
    }
    const skipped = arrangeSkipped(t, plan);
    if (plan.move.length === 0) {
      toast.info([t("streamOverlay.obs.arrangeNothing"), ...skipped].join(" "));
      return;
    }
    const confirmed = await confirm({
      title: t("streamOverlay.obs.arrangeTitle"),
      body: [
        t("streamOverlay.obs.arrangeBody", { sources: listOf(plan.move) }),
        ...skipped,
      ].join(" "),
      actionButton: t("streamOverlay.obs.arrangeConfirm"),
      cancelButton: t("common.cancel"),
      tone: "destructive",
    });
    if (confirmed) arrange.mutate();
  };

  const failure =
    setUp.error instanceof ObsBusyError
      ? t(`streamOverlay.obs.busy.${setUp.error.reason}`)
      : setUp.error instanceof ObsRebuildIncompleteError
        ? t("streamOverlay.obs.rebuildIncomplete", {
            scenes: listOf(setUp.error.missing),
          })
        : setUp.error instanceof ObsRequestError &&
            setUp.error.status === OBS_NOT_READY
          ? t("streamOverlay.obs.notReady")
          : t("streamOverlay.obs.setUpFailed");

  const error = setUp.isError && (
    <p className='text-signal-poor text-sm' role='status'>
      {failure}
    </p>
  );
  if (!connected) return error;

  return (
    <div className='space-y-2'>
      <div className='flex flex-wrap gap-2'>
        <Button
          disabled={!running || busy}
          isLoading={setUp.isPending && setUp.variables?.length === 0}
          onClick={add}>
          {t("streamOverlay.obs.setUp")}
        </Button>
        <Button
          disabled={!running || busy}
          isLoading={setUp.isPending && (setUp.variables?.length ?? 0) > 0}
          onClick={rebuild}
          variant='outline'>
          {t("streamOverlay.obs.rebuild")}
        </Button>
        <Button
          disabled={busy}
          isLoading={arrange.isPending}
          onClick={arrangeWidgets}
          title={t("streamOverlay.obs.arrangeHint")}
          variant='outline'>
          {t("streamOverlay.obs.arrange")}
        </Button>
        <Button
          disabled={!running || busy}
          isLoading={links.isPending}
          onClick={() => links.mutate()}
          title={t("streamOverlay.obs.updateLinksHint")}
          variant='ghost'>
          {t("streamOverlay.obs.updateLinks")}
        </Button>
        <Button
          disabled={busy}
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
      {error}
    </div>
  );
};
