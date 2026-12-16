import type { TFunction } from "i18next";
import { useTranslation } from "react-i18next";
import type { ReadyCheck } from "@/components/squads/squads-ready-card-types";
import { useLiveBridge } from "@/hooks/use-live-bridge";
import {
  nextMatchSkinsOn,
  nextMatchSkinsSupported,
} from "@/lib/next-match-skins";
import { usePersistedStore } from "@/lib/store";
import { twitchChannelOf } from "@/lib/stream-overlay/channel";
import {
  countNsfwSkinsOn,
  type StreamReadyRow,
  streamReadyRows,
} from "@/lib/stream-overlay/readiness";
import { socialStreamTargetOf } from "@/lib/stream-overlay/social-stream-settings";
import { useObsConnection } from "@/lib/stream-overlay/use-obs-connection";
import { useRunningOverlay } from "@/lib/stream-overlay/use-running-overlay";
import type { BridgeStatus } from "@/types/generated/BridgeStatus";

const PREFIX = "streamOverlay.ready";

const hintOf = (
  t: TFunction,
  { id, state }: StreamReadyRow,
  bridge: BridgeStatus | null,
  overlayEnabled: boolean,
): string | undefined => {
  if (id === "tiktok") return t(`${PREFIX}.tiktok.hint`);
  if (id === "socialStream" && state === "ok") {
    return t(`${PREFIX}.socialStream.hintOk`);
  }
  if (state === "ok" || state === "checking") return undefined;
  if (id === "bridge") return t(`${PREFIX}.bridge.hint.${bridge ?? "failed"}`);
  if (id === "overlay" && overlayEnabled) {
    return t(`${PREFIX}.overlay.hintNotRunning`);
  }
  if (state === "info") return t(`${PREFIX}.${id}.hintInfo`);
  return t(`${PREFIX}.${id}.hint`);
};

/** The stream checklist rows, and how each one reads. */
export const useStreamReadyRows = () => {
  const { t } = useTranslation();
  const overlayRunning = useRunningOverlay() !== null;
  const overlayEnabled = usePersistedStore(
    (state) => state.streamOverlayEnabled,
  );
  const { status: bridge, statusFailed } = useLiveBridge();
  const twitchChannelSet = usePersistedStore(
    (state) => twitchChannelOf(state.twitchChannel) !== null,
  );
  const tiktokEnabled = usePersistedStore(
    (state) => state.streamTikTok.enabled,
  );
  const socialStreamEnabled = usePersistedStore(
    (state) => state.streamSocialStream.enabled,
  );
  const socialStreamReady = usePersistedStore(
    (state) => socialStreamTargetOf(state.streamSocialStream) !== null,
  );
  const nextMatchSkins = usePersistedStore(nextMatchSkinsOn);
  const streamSafeMode = usePersistedStore((state) => state.streamSafeMode);
  const nsfwSkinsOn = usePersistedStore((state) =>
    countNsfwSkinsOn(state.localMods),
  );
  const obsConnected = useObsConnection((state) =>
    state.status === "idle" ? null : state.status === "connected",
  );
  const rows = streamReadyRows({
    overlayRunning,
    twitchChannelSet,
    tiktokEnabled,
    socialStreamEnabled,
    socialStreamReady,
    bridge,
    bridgeCheckFailed: statusFailed,
    nextMatchSkinsSupported: nextMatchSkinsSupported(),
    nextMatchSkinsOn: nextMatchSkins,
    streamSafeMode,
    nsfwSkinsOn,
    obsConnected,
  });

  const checkOf = (row: StreamReadyRow): Omit<ReadyCheck, "id"> =>
    row.state === "checking"
      ? { tone: "busy", title: t(`${PREFIX}.bridge.checking`) }
      : {
          tone: row.state,
          title: t(`${PREFIX}.${row.id}.${row.state}`, { count: nsfwSkinsOn }),
          detail: hintOf(t, row, bridge, overlayEnabled),
        };

  return { rows, checkOf };
};
