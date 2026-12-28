import { useTranslation } from "react-i18next";
import { SettingToggleRow } from "@/components/settings/setting-row";
import { usePersistedStore } from "@/lib/store";
import { OVERLAY_SCENE_PHASES } from "@/lib/stream-overlay/constants";
import { useObsConnection } from "@/lib/stream-overlay/use-obs-connection";
import { useObsSceneSwitching } from "@/lib/stream-overlay/use-obs-scene-switching";
import { StreamSceneField } from "./stream-scene-field";
import { StreamSection } from "./stream-section";
import { StreamWarningLine } from "./stream-warning-line";

export const StreamSceneNames = () => {
  const { t } = useTranslation();
  const switching = usePersistedStore(
    (state) => state.streamOverlayWidgets.scenes,
  );
  const setWidget = usePersistedStore((state) => state.setStreamOverlayWidget);
  const connected = useObsConnection((state) => state.status === "connected");
  const obs = useObsSceneSwitching();

  return (
    <StreamSection
      description={t("streamOverlay.scenes.description")}
      details={[t("streamOverlay.widgets.scenes.updateLinks")]}
      title={t("streamOverlay.scenes.title")}>
      <SettingToggleRow
        checked={switching}
        compact
        description={t("streamOverlay.widgets.scenes.description")}
        id='stream-overlay-widget-scenes'
        onCheckedChange={(enabled) => setWidget("scenes", enabled)}
        title={t("streamOverlay.widgets.scenes.title")}
      />
      {switching && !connected && (
        <p className='text-muted-foreground text-sm'>
          {t("streamOverlay.scenes.connect")}
        </p>
      )}
      {switching && obs?.canSwitch === false && (
        <StreamWarningLine text={t("streamOverlay.scenes.notAllowed")} />
      )}
      <div className='grid gap-3 md:grid-cols-2'>
        {OVERLAY_SCENE_PHASES.map((phase) => (
          <StreamSceneField
            disabled={!switching}
            key={phase}
            obsScenes={obs?.scenes}
            phase={phase}
          />
        ))}
      </div>
    </StreamSection>
  );
};
