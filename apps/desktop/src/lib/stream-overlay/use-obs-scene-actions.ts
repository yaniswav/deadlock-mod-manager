import { RuntimeError } from "@deadlock-mods/common/client-errors";
import { toast } from "@deadlock-mods/ui/components/sonner";
import { useMutation } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { createLogger } from "@/lib/logger";
import {
  OBS_PHASE_SCENES,
  reloadObsSources,
  setUpObsScenes,
} from "@/lib/obs/obs-scenes";
import { usePersistedStore } from "@/lib/store";
import { OVERLAY_SCENE_PHASES } from "./constants";
import { overlayUrl } from "./overlay-url";
import { useObsConnection } from "./use-obs-connection";
import { useRunningOverlay } from "./use-running-overlay";

const logger = createLogger("stream-overlay");

const sleep = (ms: number) => new Promise<void>((done) => setTimeout(done, ms));

const connectedClient = () => {
  const { client } = useObsConnection.getState();
  if (!client) throw new RuntimeError("OBS is not connected");
  return client;
};

/** Builds DMM's OBS scenes (`true` rebuilds them), then lets the overlay switch between them. */
export const useSetUpObsScenes = () => {
  const { t } = useTranslation();
  const running = useRunningOverlay();
  const setScene = usePersistedStore((state) => state.setStreamOverlayScene);
  const setWidget = usePersistedStore((state) => state.setStreamOverlayWidget);

  return useMutation({
    mutationFn: async (rebuild: boolean) => {
      const client = connectedClient();
      if (!running) throw new RuntimeError("The overlay is not running");
      return setUpObsScenes(
        client,
        {
          rebuild,
          // The token rides in the source URL: never log the settings.
          urlOf: (widget, scenes) =>
            overlayUrl(running.status.port, running.token, "horizontal", {
              widget,
              scenes,
              demo: false,
            }),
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
    onSuccess: ({ vertical }) => {
      for (const phase of OVERLAY_SCENE_PHASES)
        setScene(phase, OBS_PHASE_SCENES[phase]);
      setWidget("scenes", true);
      if ("detail" in vertical)
        logger
          .withMetadata({ detail: vertical.detail })
          .warn("OBS TikTok scenes were not built");
    },
    onError: (error) => logger.withError(error).warn("OBS scene set-up failed"),
    meta: { skipGlobalErrorHandler: true },
  });
};

/** Reloads DMM's Browser Sources so OBS runs the overlay's latest page. */
export const useReloadObsSources = () => {
  const { t } = useTranslation();
  return useMutation({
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
