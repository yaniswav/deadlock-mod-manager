import { memo, useState } from "react";
import { useTranslation } from "react-i18next";
import { FilterTabs } from "@/components/performance/filter-tabs";
import { OVERLAY_LAYOUTS } from "@/lib/stream-overlay/constants";
import type {
  OverlayLayout,
  OverlayWidgetId,
} from "@/lib/stream-overlay/types";
import { useRunningOverlay } from "@/lib/stream-overlay/use-running-overlay";
import { StreamSection } from "../stream-section";
import { StreamBackdropEditor } from "./stream-backdrop-editor";
import { StreamEditorCanvas } from "./stream-editor-canvas";
import { StreamEditorTheme } from "./stream-editor-theme";
import { StreamEditorWidgetList } from "./stream-editor-widget-list";

// Memoised: the Stream page re-renders on every download progress tick.
export const StreamEditor = memo(() => {
  const { t } = useTranslation();
  const [layout, setLayout] = useState<OverlayLayout>("horizontal");
  const [selected, setSelected] = useState<OverlayWidgetId | null>(null);
  const running = useRunningOverlay();

  return (
    <div className='grid gap-6 xl:h-full xl:grid-cols-[minmax(0,1fr)_420px] xl:grid-rows-[minmax(0,1fr)]'>
      <StreamSection
        className='xl:flex xl:min-h-0 xl:flex-col'
        description={t("streamOverlay.editor.description")}
        title={t("streamOverlay.editor.title")}>
        <FilterTabs
          ariaLabel={t("streamOverlay.editor.layout")}
          onValueChange={setLayout}
          tabs={OVERLAY_LAYOUTS.map((value) => ({
            value,
            label: t(`streamOverlay.editor.${value}`),
          }))}
          value={layout}
        />
        <StreamEditorCanvas
          layout={layout}
          onSelect={setSelected}
          running={running}
          selected={selected}
        />
      </StreamSection>
      <div className='space-y-6 xl:min-h-0 xl:overflow-y-auto xl:pr-1'>
        <div className='space-y-6 rounded-lg border bg-card p-4'>
          <StreamEditorWidgetList
            layout={layout}
            onSelect={setSelected}
            running={running}
            selected={selected}
          />
          <StreamEditorTheme />
        </div>
        <StreamBackdropEditor />
      </div>
    </div>
  );
});
