import { useTranslation } from "react-i18next";
import { SettingToggleRow } from "@/components/settings/setting-row";
import { usePersistedStore } from "@/lib/store";

export const StreamEnableToggle = () => {
  const { t } = useTranslation();
  const enabled = usePersistedStore((state) => state.streamOverlayEnabled);
  const setEnabled = usePersistedStore(
    (state) => state.setStreamOverlayEnabled,
  );
  return (
    <SettingToggleRow
      checked={enabled}
      description={t("streamOverlay.enable.description")}
      id='stream-overlay-enabled'
      onCheckedChange={setEnabled}
      title={t("streamOverlay.enable.title")}
    />
  );
};
