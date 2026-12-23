import { Button } from "@deadlock-mods/ui/components/button";
import { ArrowCounterClockwiseIcon } from "@phosphor-icons/react";
import { useTranslation } from "react-i18next";
import { FilterTabs } from "@/components/performance/filter-tabs";
import { SettingToggleRow } from "@/components/settings/setting-row";
import { usePersistedStore } from "@/lib/store";
import {
  OVERLAY_FONTS,
  THEME_FONT_SCALE,
  THEME_PANEL_OPACITY,
  THEME_RADIUS,
} from "@/lib/stream-overlay/constants";
import { DEFAULT_OVERLAY_THEME } from "@/lib/stream-overlay/layout-defaults";
import { StreamWarningLine } from "../stream-warning-line";
import { resetWithUndo } from "./reset-with-undo";
import { StreamEditorColor } from "./stream-editor-color";
import { StreamEditorSlider } from "./stream-editor-slider";

/** Below this, panel text can get lost over a busy game frame. */
const LEGIBLE_PANEL_OPACITY = 50;

export const StreamEditorTheme = () => {
  const { t } = useTranslation();
  const theme = usePersistedStore((state) => state.streamOverlayTheme);
  const setTheme = usePersistedStore((state) => state.setStreamOverlayTheme);
  const resetTheme = usePersistedStore(
    (state) => state.resetStreamOverlayTheme,
  );
  const reset = () =>
    resetWithUndo({
      read: () => usePersistedStore.getState().streamOverlayTheme,
      reset: resetTheme,
      restore: (before) =>
        usePersistedStore.setState({ streamOverlayTheme: before }),
      message: t("streamOverlay.editor.themeReset"),
      undoLabel: t("streamOverlay.vote.undo"),
    });
  const fontScale = Math.round(theme.fontScale * 100);

  return (
    <div className='space-y-4'>
      <div className='flex items-center justify-between gap-2'>
        <h3 className='font-semibold text-sm'>
          {t("streamOverlay.editor.themeTitle")}
        </h3>
        <Button
          icon={<ArrowCounterClockwiseIcon />}
          onClick={reset}
          size='sm'
          variant='ghost'>
          {t("streamOverlay.editor.resetTheme")}
        </Button>
      </div>
      <div className='grid grid-cols-3 gap-2'>
        <StreamEditorColor
          fallback={DEFAULT_OVERLAY_THEME.accent}
          label={t("streamOverlay.editor.accent")}
          onChange={(accent) => setTheme({ accent })}
          value={theme.accent}
        />
        <StreamEditorColor
          fallback={DEFAULT_OVERLAY_THEME.panel}
          label={t("streamOverlay.editor.panel")}
          onChange={(panel) => setTheme({ panel })}
          value={theme.panel}
        />
        <StreamEditorColor
          fallback={DEFAULT_OVERLAY_THEME.text}
          label={t("streamOverlay.editor.text")}
          onChange={(text) => setTheme({ text })}
          value={theme.text}
        />
      </div>
      <StreamEditorSlider
        label={t("streamOverlay.editor.panelOpacity")}
        max={THEME_PANEL_OPACITY.max}
        min={THEME_PANEL_OPACITY.min}
        onChange={(panelOpacity) => setTheme({ panelOpacity })}
        step={THEME_PANEL_OPACITY.step}
        value={theme.panelOpacity}
        valueLabel={t("streamOverlay.editor.percent", {
          value: theme.panelOpacity,
        })}
      />
      {theme.panelOpacity < LEGIBLE_PANEL_OPACITY && (
        <StreamWarningLine text={t("streamOverlay.editor.panelOpacityLow")} />
      )}
      <StreamEditorSlider
        label={t("streamOverlay.editor.radius")}
        max={THEME_RADIUS.max}
        min={THEME_RADIUS.min}
        onChange={(radius) => setTheme({ radius })}
        step={THEME_RADIUS.step}
        value={theme.radius}
        valueLabel={t("streamOverlay.editor.px", { value: theme.radius })}
      />
      <StreamEditorSlider
        label={t("streamOverlay.editor.fontScale")}
        max={THEME_FONT_SCALE.max * 100}
        min={THEME_FONT_SCALE.min * 100}
        onChange={(percent) => setTheme({ fontScale: percent / 100 })}
        step={THEME_FONT_SCALE.step * 100}
        value={fontScale}
        valueLabel={t("streamOverlay.editor.percent", { value: fontScale })}
      />
      <div className='space-y-2'>
        <p className='font-medium text-sm'>{t("streamOverlay.editor.font")}</p>
        <div className='flex'>
          <FilterTabs
            ariaLabel={t("streamOverlay.editor.font")}
            onValueChange={(font) => setTheme({ font })}
            tabs={OVERLAY_FONTS.map((value) => ({
              value,
              label: t(`streamOverlay.editor.fonts.${value}`),
            }))}
            value={theme.font}
          />
        </div>
      </div>
      <SettingToggleRow
        checked={theme.animations}
        compact
        description={t("streamOverlay.editor.animationsDescription")}
        id='stream-editor-animations'
        onCheckedChange={(animations) => setTheme({ animations })}
        title={t("streamOverlay.editor.animations")}
      />
    </div>
  );
};
