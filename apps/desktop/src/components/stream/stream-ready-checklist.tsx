import type { TFunction } from "i18next";
import { useTranslation } from "react-i18next";
import { SquadsReadyCardCheck } from "@/components/squads/squads-ready-card-check";
import { useLiveBridge } from "@/hooks/use-live-bridge";
import {
  nextMatchSkinsOn,
  nextMatchSkinsSupported,
} from "@/lib/next-match-skins";
import { usePersistedStore } from "@/lib/store";
import { twitchChannelOf } from "@/lib/stream-overlay/channel";
import {
  installedNsfwSkins,
  type StreamReadyRow,
  streamReadyRows,
} from "@/lib/stream-overlay/readiness";
import { socialStreamTargetOf } from "@/lib/stream-overlay/social-stream-settings";
import { useObsConnection } from "@/lib/stream-overlay/use-obs-connection";
import { useRunningOverlay } from "@/lib/stream-overlay/use-running-overlay";
import type { BridgeStatus } from "@/types/generated/BridgeStatus";
import { StreamSection } from "./stream-section";
import { READY_ROW_TARGETS, type StreamSectionTarget } from "./stream-tabs";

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

export const StreamReadyChecklist = ({
  onGoTo,
}: {
  onGoTo: (target: StreamSectionTarget) => void;
}) => {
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
  const nsfwSkinsOn = usePersistedStore(
    (state) => installedNsfwSkins(state.localMods).length,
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

  return (
    <StreamSection title={t(`${PREFIX}.title`)}>
      <ul className='flex flex-col gap-3'>
        {rows.map((row) => {
          const target =
            row.state === "warn" ? READY_ROW_TARGETS[row.id] : null;
          return (
            <SquadsReadyCardCheck
              check={
                row.state === "checking"
                  ? { tone: "busy", title: t(`${PREFIX}.bridge.checking`) }
                  : {
                      tone: row.state,
                      title: t(`${PREFIX}.${row.id}.${row.state}`, {
                        count: nsfwSkinsOn,
                      }),
                      detail: hintOf(t, row, bridge, overlayEnabled),
                      action: target
                        ? {
                            label: t(`${PREFIX}.goTo`),
                            onClick: () => onGoTo(target),
                          }
                        : undefined,
                    }
              }
              key={row.id}
            />
          );
        })}
      </ul>
    </StreamSection>
  );
};
