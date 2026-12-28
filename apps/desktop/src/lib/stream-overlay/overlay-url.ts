import type { ObsWidgetId, OverlayLayout, OverlayWidgetId } from "./types";

export const overlayOrigin = (port: number): string =>
  `http://127.0.0.1:${port}`;

type OverlayUrlOptions = {
  /** Sample data only. */
  demo?: boolean;
  scenes?: boolean;
  /** One widget on its own, for a Browser Source per widget. */
  widget?: OverlayWidgetId;
  /** DMM's animated background alone, behind the game. */
  backdrop?: boolean;
};

/** The page DMM serves on loopback. */
export const overlayUrl = (
  port: number,
  token: string,
  layout: OverlayLayout | "tiktok",
  { demo, scenes = false, widget, backdrop = false }: OverlayUrlOptions = {},
): string => {
  const params = new URLSearchParams({ t: token, layout });
  if (scenes) params.set("scenes", "1");
  if (widget) params.set("widget", widget);
  if (backdrop) params.set("backdrop", "1");
  if (demo !== undefined) params.set("demo", demo ? "1" : "0");
  return `${overlayOrigin(port)}/?${params}`;
};

/** Opening it, as a Stream Deck key does, asks DMM to start a chat vote. */
export const startVoteUrl = (port: number, token: string): string =>
  `${overlayOrigin(port)}/api/start-vote?${new URLSearchParams({ t: token })}`;

/** The page of one of DMM's widget sources in OBS. */
export const obsWidgetUrl = (
  port: number,
  token: string,
  widget: ObsWidgetId,
  scenes: boolean,
): string =>
  widget === "tiktokVote"
    ? overlayUrl(port, token, "tiktok", { widget: "vote", demo: false })
    : overlayUrl(port, token, "horizontal", { widget, scenes, demo: false });

/**
 * The editor page: sample data only, so no token; the layout comes with the
 * config DMM posts, so switching it does not reload the frame.
 */
export const editorUrl = (port: number): string =>
  `${overlayOrigin(port)}/?edit=1`;

/**
 * OBS reads these when a link is dropped on its preview, and creates a Browser
 * Source with that name and size (https://obsproject.com/tools/browser-drag-and-drop).
 */
export const obsDropUrl = (
  url: string,
  name: string,
  { width, height }: { width: number; height: number },
): string =>
  // OBS shows a + in the source name literally, so spaces go out as %20.
  `${url}&layer-name=${encodeURIComponent(name)}&layer-width=${width}&layer-height=${height}`;
