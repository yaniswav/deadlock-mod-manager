import { useTranslation } from "react-i18next";
import { SettingToggleRow } from "@/components/settings/setting-row";
import { usePersistedStore } from "@/lib/store";
import { OVERLAY_WIDGET_KEYS } from "@/lib/stream-overlay/constants";
import { StreamSection } from "./stream-section";

export const StreamWidgetToggles = () => {
  const { t } = useTranslation();
  const widgets = usePersistedStore((state) => state.streamOverlayWidgets);
  const setWidget = usePersistedStore((state) => state.setStreamOverlayWidget);

  return (
    <StreamSection title={t("streamOverlay.widgets.title")}>
      <div className='grid gap-4 md:grid-cols-2'>
        {OVERLAY_WIDGET_KEYS.map((widget) => (
          <SettingToggleRow
            checked={widgets[widget]}
            compact
            description={t(`streamOverlay.widgets.${widget}.description`)}
            id={`stream-overlay-widget-${widget}`}
            key={widget}
            onCheckedChange={(enabled) => setWidget(widget, enabled)}
            title={t(`streamOverlay.widgets.${widget}.title`)}
          />
        ))}
      </div>
    </StreamSection>
  );
};
