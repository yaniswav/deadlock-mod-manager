import type { TFunction } from "i18next";
import { useTranslation } from "react-i18next";
import type { ReadyCheck } from "@/components/squads/squads-ready-card-types";
import { useLiveBridge } from "@/hooks/use-live-bridge";
import { useGameRunning } from "@/hooks/use-mod-health";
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
import { sceneSwitchingWorks } from "@/lib/stream-overlay/scene-check";
import { socialStreamTargetOf } from "@/lib/stream-overlay/social-stream-settings";
import { toneOf } from "@/lib/stream-overlay/stream-steps";
import { useTikFinityLink } from "@/lib/stream-overlay/tikfinity-link";
import { useOverlayPages } from "@/lib/stream-overlay/use-overlay-listeners";
import { useObsConnection } from "@/lib/stream-overlay/use-obs-connection";
import { useObsSceneSwitching } from "@/lib/stream-overlay/use-obs-scene-switching";
import { useRunningOverlay } from "@/lib/stream-overlay/use-running-overlay";
import type { BridgeStatus } from "@/types/generated/BridgeStatus";

const PREFIX = "streamOverlay.ready";

const hintOf = (
  t: TFunction,
  { id, state }: StreamReadyRow,
  bridge: BridgeStatus | null,
): string | undefined => {
  if (state === "ok" || state === "checking") return undefined;
  if (id === "bridge") return t(`${PREFIX}.bridge.hint.${bridge ?? "failed"}`);
  if (state === "silent") return t(`${PREFIX}.tiktok.hintSilent`);
  if (state === "info") return t(`${PREFIX}.${id}.hintInfo`);
  return t(`${PREFIX}.${id}.hint`);
};

/** The stream checklist rows, and how the Twitch and game rows read in Setup. */
export const useStreamReadyRows = () => {
  const { t } = useTranslation();
  const overlayRunning = useRunningOverlay() !== null;
  const overlayPages = useOverlayPages(overlayRunning) ?? null;
  const { status: bridge, statusFailed } = useLiveBridge();
  const twitchChannelSet = usePersistedStore(
    (state) => twitchChannelOf(state.twitchChannel) !== null,
  );
  const tiktokEnabled = usePersistedStore(
    (state) => state.streamTikTok.enabled,
  );
  const tikFinityConnected = useTikFinityLink((state) => state.connected);
  const tikTokChatRead = useTikFinityLink((state) => state.chatRead);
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
  const switching = usePersistedStore(
    (state) => state.streamOverlayWidgets.scenes,
  );
  const sceneNames = usePersistedStore((state) => state.streamOverlayScenes);
  const obsScenes = useObsSceneSwitching();
  // The vote checklist reads the same query through useLiveHero.
  const gameRunning = useGameRunning();
  const rows = streamReadyRows({
    overlayRunning,
    overlayPages,
    twitchChannelSet,
    tiktokEnabled,
    tikFinityConnected,
    tikTokChatRead,
    socialStreamEnabled,
    socialStreamReady,
    bridge,
    bridgeCheckFailed: statusFailed,
    nextMatchSkinsSupported: nextMatchSkinsSupported(),
    nextMatchSkinsOn: nextMatchSkins,
    streamSafeMode,
    nsfwSkinsOn,
    obsConnected,
    sceneSwitchingWorks:
      switching && obsScenes
        ? sceneSwitchingWorks(sceneNames, obsScenes)
        : null,
    gameRunning,
  });

  const checkOf = (row: StreamReadyRow): Omit<ReadyCheck, "id"> =>
    row.state === "checking"
      ? { tone: "busy", title: t(`${PREFIX}.bridge.checking`) }
      : {
          tone: toneOf(row.state),
          title: t(`${PREFIX}.${row.id}.${row.state}`),
          detail: hintOf(t, row, bridge),
        };

  return { rows, checkOf };
};
