import { useTranslation } from "react-i18next";
import { SettingToggleRow } from "@/components/settings/setting-row";
import { usePersistedStore } from "@/lib/store";
import { countNsfwSkinsOn } from "@/lib/stream-overlay/readiness";
import type { VoteGap } from "@/lib/stream-overlay/vote-blocker";
import { StreamWarningLine } from "./stream-warning-line";

type StreamQuickTogglesProps = {
  onOpen: (place: VoteGap["place"]) => void;
};

/** The two switches a streamer flips mid-stream; their details live in Setup. */
export const StreamQuickToggles = ({ onOpen }: StreamQuickTogglesProps) => {
  const { t } = useTranslation();
  const autoVote = usePersistedStore((state) => state.streamAutoVote.enabled);
  const setAutoVote = usePersistedStore((state) => state.setStreamAutoVote);
  const safe = usePersistedStore((state) => state.streamSafeMode);
  const setSafe = usePersistedStore((state) => state.setStreamSafeMode);

  const nsfwOn = usePersistedStore((state) =>
    countNsfwSkinsOn(state.localMods),
  );

  return (
    <div className='space-y-3 rounded-lg border bg-card p-4'>
      <SettingToggleRow
        checked={autoVote}
        compact
        description={t("streamOverlay.autoVote.description")}
        id='stream-auto-vote'
        onCheckedChange={(on) => setAutoVote({ enabled: on })}
        title={t("streamOverlay.autoVote.toggle")}
      />
      <SettingToggleRow
        checked={safe}
        compact
        description={t("streamOverlay.safe.toggleHint")}
        id='stream-safe-mode'
        notes={
          nsfwOn > 0 && (
            <button
              className='text-left hover:underline'
              onClick={() => onOpen("safe")}
              type='button'>
              <StreamWarningLine
                text={t("streamOverlay.safe.ownOn", { count: nsfwOn })}
              />
            </button>
          )
        }
        onCheckedChange={setSafe}
        title={t("streamOverlay.safe.toggle")}
      />
    </div>
  );
};
