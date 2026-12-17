import { useEffect, useRef } from "react";
import { usePersistedStore } from "@/lib/store";
import { editorMessageFrom } from "./editor-message";
import type { EditorConfigMessage, OverlayWidgetId } from "./types";

const postConfig = (
  frame: HTMLIFrameElement | null,
  config: EditorConfigMessage,
  origin: string,
) => frame?.contentWindow?.postMessage(config, origin);

/**
 * Keeps the editor frame on the store's layouts and theme, and stores the
 * places it reports. Only the frame DMM embedded, on the overlay's own origin,
 * is heard, and not at all in the read-only TikTok view.
 */
export const useEditorFrame = (
  origin: string,
  config: EditorConfigMessage,
  onSelect: (widget: OverlayWidgetId | null) => void,
) => {
  const readOnly = config.tiktok !== null;
  const frameRef = useRef<HTMLIFrameElement>(null);
  const setWidgetPlacement = usePersistedStore(
    (state) => state.setWidgetPlacement,
  );

  // Before the page loads the frame holds about:blank, which drops a post
  // aimed at the overlay's origin; onLoad sends it again.
  useEffect(() => {
    postConfig(frameRef.current, config, origin);
  }, [config, origin]);

  useEffect(() => {
    const listener = (event: MessageEvent) => {
      if (readOnly) return;
      const message = editorMessageFrom(event, {
        origin,
        window: frameRef.current?.contentWindow ?? null,
      });
      if (message?.type === "dmm-overlay-select") {
        onSelect(message.widget);
      } else if (message?.type === "dmm-overlay-place") {
        onSelect(message.widget);
        setWidgetPlacement(message.layout, message.widget, message.placement);
      }
    };
    window.addEventListener("message", listener);
    return () => window.removeEventListener("message", listener);
  }, [origin, onSelect, setWidgetPlacement, readOnly]);

  return {
    frameRef,
    onLoad: () => postConfig(frameRef.current, config, origin),
  };
};
