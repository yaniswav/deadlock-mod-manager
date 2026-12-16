import { useTranslation } from "react-i18next";
import { SettingToggleRow } from "@/components/settings/setting-row";
import { usePersistedStore } from "@/lib/store";

/** The two switches a streamer flips mid-stream; their details live in Setup. */
export const StreamQuickToggles = () => {
  const { t } = useTranslation();
  const autoVote = usePersistedStore((state) => state.streamAutoVote.enabled);
  const setAutoVote = usePersistedStore((state) => state.setStreamAutoVote);
  const safe = usePersistedStore((state) => state.streamSafeMode);
  const setSafe = usePersistedStore((state) => state.setStreamSafeMode);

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
        onCheckedChange={setSafe}
        title={t("streamOverlay.safe.toggle")}
      />
    </div>
  );
};
