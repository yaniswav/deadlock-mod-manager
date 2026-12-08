import { RuntimeError } from "@deadlock-mods/common/client-errors";
import { toCanvas } from "html-to-image";
import { createViewerRecorder } from "@/components/foundry/viewer-capture";

/** Wide pages for screens; tall ones for vertical video apps. */
export type RitualFormat = "wide" | "tall";

/** Pages are laid out at this size and exported twice as large: 1920x1080 or 1080x1920. */
export const PAGE_SIZE = {
  wide: { width: 960, height: 540 },
  tall: { width: 540, height: 960 },
} as const satisfies Record<RitualFormat, { width: number; height: number }>;
const EXPORT_RATIO = 2;
// html-to-image otherwise swaps a failed image for nothing, for the whole session.
const TRANSPARENT_PIXEL =
  "data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7";

const VIDEO_PAGE_MS = 3200;
const VIDEO_FADE_MS = 450;
const VIDEO_FPS = 30;
const VIDEO_TYPES = [
  "video/mp4;codecs=avc1.42E01E",
  "video/mp4",
  "video/webm;codecs=vp9",
  "video/webm",
];

export const renderPage = (
  node: HTMLElement,
  format: RitualFormat,
): Promise<HTMLCanvasElement> =>
  toCanvas(node, {
    pixelRatio: EXPORT_RATIO,
    cacheBust: true,
    imagePlaceholder: TRANSPARENT_PIXEL,
    ...PAGE_SIZE[format],
  });

export const canvasToPng = (canvas: HTMLCanvasElement): Promise<Blob | null> =>
  new Promise((resolve) => canvas.toBlob(resolve, "image/png"));

/** The extension a recorded video is saved under. */
export const videoExtension = (blob: Blob) =>
  blob.type.startsWith("video/mp4") ? "mp4" : "webm";

/**
 * Plays the pages one after the other on a canvas and records it, each page
 * easing in slightly and fading into the next. Recording runs in real time,
 * so it takes as long as the video.
 */
export const recordStory = async (
  pages: HTMLCanvasElement[],
): Promise<Blob> => {
  const [first] = pages;
  if (!first) throw new RuntimeError("No page to record");
  const canvas = document.createElement("canvas");
  canvas.width = first.width;
  canvas.height = first.height;
  const context = canvas.getContext("2d");
  if (!context) throw new RuntimeError("No 2D canvas to record on");

  const total = pages.length * VIDEO_PAGE_MS;
  const drawPage = (page: HTMLCanvasElement, into: number, alpha: number) => {
    const zoom = 1 + 0.035 * Math.min(1, into / VIDEO_PAGE_MS);
    const width = canvas.width * zoom;
    const height = canvas.height * zoom;
    context.globalAlpha = alpha;
    context.drawImage(
      page,
      (canvas.width - width) / 2,
      (canvas.height - height) / 2,
      width,
      height,
    );
  };
  const started = performance.now();
  const draw = () => {
    const elapsed = Math.min(performance.now() - started, total - 1);
    const index = Math.floor(elapsed / VIDEO_PAGE_MS);
    const into = elapsed - index * VIDEO_PAGE_MS;
    const page = pages[index];
    const next = pages[index + 1];
    context.globalAlpha = 1;
    context.fillStyle = "#000";
    context.fillRect(0, 0, canvas.width, canvas.height);
    if (page) drawPage(page, into, 1);
    const fading = into - (VIDEO_PAGE_MS - VIDEO_FADE_MS);
    if (next && fading > 0) drawPage(next, 0, fading / VIDEO_FADE_MS);
  };

  draw();
  const recorder = createViewerRecorder(canvas, {
    limitMs: total + 2000,
    mimeTypes: VIDEO_TYPES,
  });
  // An interval keeps drawing when the window loses focus, where animation frames stop.
  const timer = window.setInterval(draw, 1000 / VIDEO_FPS);
  const stop = window.setTimeout(() => recorder.stop(), total);
  try {
    return await recorder.record();
  } finally {
    window.clearInterval(timer);
    window.clearTimeout(stop);
    recorder.dispose();
  }
};
