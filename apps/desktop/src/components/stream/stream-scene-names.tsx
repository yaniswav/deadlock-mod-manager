import { Input } from "@deadlock-mods/ui/components/input";
import { Label } from "@deadlock-mods/ui/components/label";
import { useTranslation } from "react-i18next";
import { SettingToggleRow } from "@/components/settings/setting-row";
import { usePersistedStore } from "@/lib/store";
import { OVERLAY_SCENE_PHASES } from "@/lib/stream-overlay/constants";
import { StreamSection } from "./stream-section";

export const StreamSceneNames = () => {
  const { t } = useTranslation();
  const scenes = usePersistedStore((state) => state.streamOverlayScenes);
  const setScene = usePersistedStore((state) => state.setStreamOverlayScene);
  const switching = usePersistedStore(
    (state) => state.streamOverlayWidgets.scenes,
  );
  const setWidget = usePersistedStore((state) => state.setStreamOverlayWidget);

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
      <div className='grid gap-3 md:grid-cols-2'>
        {OVERLAY_SCENE_PHASES.map((phase) => (
          <div className='space-y-1.5' key={phase}>
            <Label htmlFor={`stream-overlay-scene-${phase}`}>
              {t(`streamOverlay.scenes.${phase}`)}
            </Label>
            <Input
              autoComplete='off'
              disabled={!switching}
              id={`stream-overlay-scene-${phase}`}
              maxLength={128}
              onChange={(event) => setScene(phase, event.target.value)}
              spellCheck={false}
              value={scenes[phase]}
            />
          </div>
        ))}
      </div>
    </StreamSection>
  );
};
