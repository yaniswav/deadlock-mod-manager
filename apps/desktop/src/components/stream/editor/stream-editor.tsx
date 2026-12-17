import { Button } from "@deadlock-mods/ui/components/button";
import { memo, useState } from "react";
import { useTranslation } from "react-i18next";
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

type StreamEditorProps = {
  /** Look edits the widgets; background edits the TikTok scene's background. */
  mode: "look" | "background";
};

// Memoised: the Stream page re-renders on every download progress tick.
export const StreamEditor = memo(({ mode }: StreamEditorProps) => {
  const { t } = useTranslation();
  const [lookView, setLookView] = useState<EditorView>("horizontal");
  const [selected, setSelected] = useState<OverlayWidgetId | null>(null);
  const [backdropAlone, setBackdropAlone] = useState(false);
  const running = useRunningOverlay();
  const look = mode === "look";
  const view = look ? lookView : "tiktok";
  const tiktok = view === "tiktok";

  return (
    <div className='grid gap-6 xl:h-full xl:grid-cols-[minmax(0,1fr)_420px] xl:grid-rows-[minmax(0,1fr)]'>
      <StreamSection
        className='xl:flex xl:min-h-0 xl:flex-col'
        description={t(
          look
            ? "streamOverlay.editor.description"
            : "streamOverlay.backdrop.description",
        )}
        details={look ? [t("streamOverlay.editor.details")] : undefined}
        title={t(
          look ? "streamOverlay.editor.title" : "streamOverlay.backdrop.title",
        )}>
        {look && (
          <FilterTabs
            ariaLabel={t("streamOverlay.editor.layout")}
            onValueChange={setLookView}
            tabs={LOOK_VIEWS.map((value) => ({
              value,
              label: t(`streamOverlay.editor.${value}`),
            }))}
            value={lookView}
          />
        )}
        {tiktok && (
          <div className='flex flex-wrap items-center justify-between gap-2'>
            <p className='text-muted-foreground text-xs'>
              {t("streamOverlay.editor.tiktokNote")}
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
        {look ? (
          <div className='space-y-6 rounded-lg border bg-card p-4'>
            <StreamEditorWidgetList
              // The TikTok scene's widgets are the 16:9 Browser Sources.
              layout={lookView === "tiktok" ? "horizontal" : lookView}
              onSelect={setSelected}
              resettable={!tiktok}
              running={running}
              // No row opens its size and position controls in the read-only view.
              selected={tiktok ? null : selected}
            />
            <StreamEditorTheme />
          </div>
        ) : (
          <StreamBackdropEditor />
        )}
      </div>
    </div>
  );
});
