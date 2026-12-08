import { toCanvas } from "html-to-image";

/** Wide pages for screens; tall ones for vertical video apps. */
export type RitualFormat = "wide" | "tall";

/** Pages are laid out at this size and exported twice as large: 1920x1080 or 1080x1920. */
export const PAGE_SIZE = {
  wide: { width: 960, height: 540 },
  tall: { width: 540, height: 960 },
} as const satisfies Record<RitualFormat, { width: number; height: number }>;
export const EXPORT_RATIO = 2;
// html-to-image otherwise swaps a failed image for nothing, for the whole session.
const TRANSPARENT_PIXEL =
  "data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7";

export const VIDEO_TYPES = [
  // High profile first: Baseline smears fine detail into blocks at 1080x1920.
  "video/mp4;codecs=avc1.640028",
  "video/mp4;codecs=avc1.42E01E",
  "video/mp4",
  "video/webm;codecs=vp9",
  "video/webm",
];

/** `fresh` refetches the page's images; a filmed page skips that on every frame after its first. */
export const renderPage = (
  node: HTMLElement,
  format: RitualFormat,
  fresh = true,
): Promise<HTMLCanvasElement> =>
  toCanvas(node, {
    pixelRatio: EXPORT_RATIO,
    cacheBust: fresh,
    imagePlaceholder: TRANSPARENT_PIXEL,
    ...PAGE_SIZE[format],
  });

export const canvasToPng = (canvas: HTMLCanvasElement): Promise<Blob | null> =>
  new Promise((resolve) => canvas.toBlob(resolve, "image/png"));

/** The extension the video will be saved under, from what this webview can record; null when it can't. */
export const videoExtension = () => {
  const type = VIDEO_TYPES.find((candidate) =>
    MediaRecorder.isTypeSupported(candidate),
  );
  if (!type) return null;
  return type.startsWith("video/mp4") ? "mp4" : "webm";
};
