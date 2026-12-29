import { RuntimeError } from "@deadlock-mods/common/client-errors";
import { toast } from "@deadlock-mods/ui/components/sonner";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import type { TFunction } from "i18next";
import { useTranslation } from "react-i18next";
import { createLogger } from "@/lib/logger";
import { gameVoteSizes } from "@/lib/obs/game-vote";
import {
  arrangeObsLandscape,
  OBS_PHASE_SCENES,
  ObsArrangeError,
  type ObsArrangePlan,
  ObsBusyError,
  planObsAdd,
  planObsArrange,
  planObsSetup,
  reloadObsSources,
  resizeObsGameVote,
  setUpObsScenes,
  updateObsSourceLinks,
} from "@/lib/obs/obs-scenes";
import { usePersistedStore } from "@/lib/store";
import { OVERLAY_SCENE_PHASES } from "./constants";
import { obsWidgetUrl, overlayUrl } from "./overlay-url";
import { OBS_SCENE_KEY, useObsConnection } from "./use-obs-connection";
import { OBS_SWITCHING_KEY } from "./use-obs-scene-switching";
import { useRunningOverlay } from "./use-running-overlay";

const logger = createLogger("stream-overlay");

const sleep = (ms: number) => new Promise<void>((done) => setTimeout(done, ms));

const connectedClient = () => {
  const { client } = useObsConnection.getState();
  if (!client) throw new RuntimeError("OBS is not connected");
  return client;
};

/** What set-up would add, leave and rebuild in OBS, read without changing anything. */
export const planObsScenes = () => planObsSetup(connectedClient());

/** The main scenes Set up would add or leave, from the scene list alone. */
export const planObsAddScenes = () => planObsAdd(connectedClient());

const themeFontScale = () =>
  usePersistedStore.getState().streamOverlayTheme.fontScale;

/** The size the slider shows: the streamer's, or the largest that fits their text size. */
const shownVoteSize = () =>
  Math.min(
    usePersistedStore.getState().streamObsVoteSize,
    gameVoteSizes(themeFontScale()).readable,
  );

/** What Arrange would move and leave in DMM's TikTok landscape scene, for the current theme. */
export const planObsArrangeWidgets = () =>
  planObsArrange(connectedClient(), themeFontScale());

/** One sentence per kind of widget source Arrange cannot place as a new scene would. */
export const arrangeSkipped = (t: TFunction, plan: ObsArrangePlan) =>
  (["locked", "transformed", "duplicates", "oldVote"] as const)
    .filter((kind) => plan[kind].length > 0)
    .map((kind) =>
      t(`streamOverlay.obs.arrangeSkipped.${kind}`, {
        sources: plan[kind].join(", "),
      }),
    );

/** The message key for a failed or refused Arrange. */
export const arrangeErrorKey = (error: Error | null) =>
  error instanceof ObsBusyError
    ? `streamOverlay.obs.arrangeBusy.${error.reason}`
    : error instanceof ObsArrangeError
      ? `streamOverlay.obs.arrangeRefused.${error.reason}`
      : "streamOverlay.obs.arrangeFailed";

/** Moves and resizes DMM's widget sources in its TikTok landscape scene to the current layout. */
export const useArrangeObsWidgets = () => {
  const { t } = useTranslation();
  return useMutation({
    mutationKey: OBS_SCENE_KEY,
    mutationFn: async () =>
      arrangeObsLandscape(connectedClient(), themeFontScale()),
    onSuccess: (plan) =>
      toast.success(
        [
          t("streamOverlay.obs.arranged", { count: plan.move.length }),
          ...arrangeSkipped(t, plan),
        ].join(" "),
      ),
    onError: (error) => {
      logger.withError(error).warn("Could not arrange the TikTok widgets");
      toast.error(t(arrangeErrorKey(error)));
    },
    meta: { skipGlobalErrorHandler: true },
  });
};

/** Puts DMM's vote in its in-game scene at the streamer's size. */
export const useResizeObsVote = () => {
  const { t } = useTranslation();
  return useMutation({
    mutationKey: OBS_SCENE_KEY,
    mutationFn: async () =>
      resizeObsGameVote(connectedClient(), themeFontScale(), shownVoteSize()),
    onSuccess: (outcome) =>
      outcome === "resized"
        ? toast.success(t("streamOverlay.obs.voteSize.resized"))
        : toast.info(t(`streamOverlay.obs.voteSize.${outcome}`)),
    onError: (error) => {
      logger.withError(error).warn("Could not resize the in-game vote");
      toast.error(
        t(
          error instanceof ObsBusyError
            ? arrangeErrorKey(error)
            : "streamOverlay.obs.voteSize.failed",
        ),
      );
    },
    meta: { skipGlobalErrorHandler: true },
  });
};

/** Reads OBS's scenes again before the operation counts as over, so no old verdict shows after it. */
const useRefreshSceneCheck = () => {
  const queryClient = useQueryClient();
  return () => queryClient.invalidateQueries({ queryKey: OBS_SWITCHING_KEY });
};

/**
 * Adds DMM's OBS scenes; listed names are rebuilt when still DMM's. Phases point at
 * the scenes this run made; scene switching stays as the streamer set it.
 */
export const useSetUpObsScenes = () => {
  const { t } = useTranslation();
  const refreshSceneCheck = useRefreshSceneCheck();
  const running = useRunningOverlay();
  const setScene = usePersistedStore((state) => state.setStreamOverlayScene);
  const sceneSwitching = usePersistedStore(
    (state) => state.streamOverlayWidgets.scenes,
  );

  return useMutation({
    mutationKey: OBS_SCENE_KEY,
    mutationFn: async (rebuild: readonly string[]) => {
      const client = connectedClient();
      if (!running) throw new RuntimeError("The overlay is not running");
      return setUpObsScenes(
        client,
        {
          rebuild,
          sceneSwitching,
          fontScale: themeFontScale(),
          voteSize: shownVoteSize(),
          // The token rides in the source URL: never log the settings.
          urlOf: (widget, scenes) =>
            obsWidgetUrl(running.status.port, running.token, widget, scenes),
          backdropUrl: overlayUrl(
            running.status.port,
            running.token,
            "vertical",
            { backdrop: true },
          ),
          texts: {
            skinHint: t("streamOverlay.obs.sceneText.skinHint"),
            soonTitle: t("streamOverlay.obs.sceneText.soonTitle"),
            brbTitle: t("streamOverlay.obs.sceneText.brbTitle"),
            votePitch: t("streamOverlay.obs.sceneText.votePitch"),
            verticalSoonTitle: t(
              "streamOverlay.obs.sceneText.verticalSoonTitle",
            ),
          },
        },
        sleep,
      );
    },
    onSuccess: ({ made, existing, vertical }) => {
      // Fills only phases the streamer left empty; their own picks stay.
      const current = usePersistedStore.getState().streamOverlayScenes;
      const present = new Set([...made, ...existing]);
      for (const phase of OVERLAY_SCENE_PHASES) {
        if (current[phase] === "" && present.has(OBS_PHASE_SCENES[phase]))
          setScene(phase, OBS_PHASE_SCENES[phase]);
      }
      if ("detail" in vertical)
        logger
          .withMetadata({ detail: vertical.detail })
          .warn("OBS TikTok scenes were not built");
    },
    onError: (error) => logger.withError(error).warn("OBS scene set-up failed"),
    onSettled: refreshSceneCheck,
    meta: { skipGlobalErrorHandler: true },
  });
};

/** Reloads DMM's Browser Sources so OBS runs the overlay's latest page. */
export const useReloadObsSources = () => {
  const { t } = useTranslation();
  return useMutation({
    mutationKey: OBS_SCENE_KEY,
    mutationFn: async () => reloadObsSources(connectedClient()),
    onSuccess: (count) =>
      count === 0
        ? toast.info(t("streamOverlay.obs.reloadedNone"))
        : toast.success(t("streamOverlay.obs.reloaded", { count })),
    onError: (error) => {
      logger.withError(error).warn("Could not reload the OBS sources");
      toast.error(t("streamOverlay.obs.reloadFailed"));
    },
    meta: { skipGlobalErrorHandler: true },
  });
};

/** Points DMM's widget sources in OBS at the current overlay link, and nothing else. */
export const useUpdateObsLinks = () => {
  const { t } = useTranslation();
  const refreshSceneCheck = useRefreshSceneCheck();
  const running = useRunningOverlay();
  const sceneSwitching = usePersistedStore(
    (state) => state.streamOverlayWidgets.scenes,
  );
  return useMutation({
    mutationKey: OBS_SCENE_KEY,
    mutationFn: async () => {
      const client = connectedClient();
      if (!running) throw new RuntimeError("The overlay is not running");
      // The token rides in the source URL: never log the links.
      return updateObsSourceLinks(
        client,
        (widget) =>
          obsWidgetUrl(
            running.status.port,
            running.token,
            widget,
            sceneSwitching && widget === "skinPopup",
          ),
        sceneSwitching,
        overlayUrl(running.status.port, running.token, "vertical", {
          backdrop: true,
        }),
      );
    },
    onSuccess: (count) =>
      count === 0
        ? toast.info(t("streamOverlay.obs.linksNone"))
        : toast.success(t("streamOverlay.obs.linksUpdated", { count })),
    onError: (error) => {
      logger.withError(error).warn("Could not update the OBS links");
      toast.error(t("streamOverlay.obs.linksFailed"));
    },
    onSettled: refreshSceneCheck,
    meta: { skipGlobalErrorHandler: true },
  });
};
