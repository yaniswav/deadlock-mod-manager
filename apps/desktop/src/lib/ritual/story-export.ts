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
/**
 * html-to-image copies an <svg> without its computed styles, so whatever its
 * children are animating would be lost: pin those values inline while it renders.
 */
const pinSvgAnimations = (node: HTMLElement) => {
  const pinned: { element: SVGElement; style: string }[] = [];
  for (const element of node.querySelectorAll<SVGElement>("svg *")) {
    const animations = element.getAnimations();
    if (animations.length === 0) continue;
    const computed = getComputedStyle(element);
    pinned.push({ element, style: element.getAttribute("style") ?? "" });
    for (const animation of animations) {
      if (!(animation.effect instanceof KeyframeEffect)) continue;
      for (const keyframe of animation.effect.getKeyframes())
        for (const property of Object.keys(keyframe)) {
          if (
            ["offset", "easing", "composite", "computedOffset"].includes(
              property,
            )
          )
            continue;
          const name = property.replace(/[A-Z]/g, (c) => `-${c.toLowerCase()}`);
          // A transform only means something with the box and origin it turns around.
          const names = ["transform", "scale", "rotate", "translate"].includes(
            name,
          )
            ? [name, "transform-box", "transform-origin"]
            : [name];
          for (const pin of names)
            element.style.setProperty(pin, computed.getPropertyValue(pin));
        }
    }
  }
  return () => {
    for (const { element, style } of pinned)
      element.setAttribute("style", style);
  };
};

export const renderPage = async (
  node: HTMLElement,
  format: RitualFormat,
  fresh = true,
): Promise<HTMLCanvasElement> => {
  const unpin = pinSvgAnimations(node);
  try {
    return await toCanvas(node, {
      pixelRatio: EXPORT_RATIO,
      cacheBust: fresh,
      imagePlaceholder: TRANSPARENT_PIXEL,
      ...PAGE_SIZE[format],
    });
  } finally {
    unpin();
  }
};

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
