import { Button } from "@deadlock-mods/ui/components/button";
import { memo, useState } from "react";
import { useTranslation } from "react-i18next";
import { create } from "zustand";
import { FilterTabs } from "@/components/performance/filter-tabs";
import { OVERLAY_LAYOUTS } from "@/lib/stream-overlay/constants";
import type { EditorView, OverlayWidgetId } from "@/lib/stream-overlay/types";
import { useRunningOverlay } from "@/lib/stream-overlay/use-running-overlay";
import { StreamSection } from "../stream-section";
import { StreamBackdropEditor } from "./stream-backdrop-editor";
import { StreamEditorCanvas } from "./stream-editor-canvas";
import { StreamEditorTheme } from "./stream-editor-theme";
import { StreamEditorWidgetList } from "./stream-editor-widget-list";

const LOOK_VIEWS: readonly EditorView[] = [...OVERLAY_LAYOUTS, "tiktok"];

/** Not persisted: the view stays chosen across tabs and pages until the app closes. */
const useLookView = create<{ view: EditorView }>()(() => ({
  view: "horizontal",
}));

// Memoised: the Stream page re-renders on every download progress tick.
export const StreamEditor = memo(() => {
  const { t } = useTranslation();
  const view = useLookView((state) => state.view);
  const [selected, setSelected] = useState<OverlayWidgetId | null>(null);
  const [backdropAlone, setBackdropAlone] = useState(false);
  const running = useRunningOverlay();
  const tiktok = view === "tiktok";

  return (
    <div className='grid gap-6 xl:h-full xl:grid-cols-[minmax(0,1fr)_420px] xl:grid-rows-[minmax(0,1fr)]'>
      <StreamSection
        className='xl:flex xl:min-h-0 xl:flex-col'
        description={t(
          tiktok
            ? "streamOverlay.editor.tiktokNote"
            : "streamOverlay.editor.description",
        )}
        details={tiktok ? undefined : [t("streamOverlay.editor.details")]}
        title={t("streamOverlay.editor.title")}>
        <div className='flex'>
          <FilterTabs
            ariaLabel={t("streamOverlay.editor.layout")}
            onValueChange={(next) => useLookView.setState({ view: next })}
            tabs={LOOK_VIEWS.map((value) => ({
              value,
              label: t(`streamOverlay.editor.${value}`),
            }))}
            value={view}
          />
        </div>
        {tiktok && (
          <div className='flex flex-wrap items-center justify-between gap-2'>
            <p className='text-muted-foreground text-xs'>
              {t("streamOverlay.editor.tiktokHelper")}
            </p>
            <Button
              onClick={() => setBackdropAlone((alone) => !alone)}
              size='sm'
              variant='ghost'>
              {backdropAlone
                ? t("streamOverlay.backdrop.layoutShow")
                : t("streamOverlay.backdrop.layoutHide")}
            </Button>
          </div>
        )}
        <StreamEditorCanvas
          backdropAlone={backdropAlone}
          onSelect={setSelected}
          running={running}
          selected={selected}
          view={view}
        />
      </StreamSection>
      <div className='space-y-6 xl:min-h-0 xl:overflow-y-auto xl:pr-1'>
        {tiktok && <StreamBackdropEditor />}
        <div className='space-y-6 rounded-lg border bg-card p-4'>
          <StreamEditorWidgetList
            // The TikTok scene's widgets are the 16:9 Browser Sources.
            layout={tiktok ? "horizontal" : view}
            onSelect={setSelected}
            resettable={!tiktok}
            running={running}
            // No row opens its size and position controls in the read-only view.
            selected={tiktok ? null : selected}
          />
          <StreamEditorTheme />
        </div>
      </div>
    </div>
  );
});
