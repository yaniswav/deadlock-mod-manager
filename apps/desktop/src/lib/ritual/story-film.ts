import { RuntimeError } from "@deadlock-mods/common/client-errors";
import { invoke } from "@tauri-apps/api/core";
import { flushSync } from "react-dom";
import { createViewerRecorder } from "@/components/foundry/viewer-capture";
import { createFilmEncoder, filmEncoderConfig } from "./film-encoder";
import type { FilmClock } from "./ritual-clock";
import {
  EXPORT_RATIO,
  PAGE_SIZE,
  type RitualFormat,
  renderPage,
  VIDEO_TYPES,
  videoExtension,
} from "./story-export";

const FILM_FPS = 24;
const FRAME_MS = 1000 / FILM_FPS;
/** Every page plays at least this long, and no entrance is filmed past the cap. */
const MIN_ENTRANCE_MS = 1200;
const MAX_ENTRANCE_MS = 6000;
/** Background loops that outlast any entrance: they keep moving but don't hold the page. */
const AMBIENT = new Set(["ritual-drift", "ritual-smoke"]);
/** Once its entrance has played, a page is filmed this much longer, then fades into the next. */
const HOLD_MS = 1200;
const FADE_MS = 400;
const FRAME_QUALITY = 0.9;
/** Frames decoded ahead of the one on screen, so playback never waits on a decode. */
const DECODE_AHEAD = 12;
const MIN_FRAME_GAP_MS = 4;

const nextTask = () =>
  new Promise<void>((resolve) => window.setTimeout(resolve, 0));

const toJpeg = (canvas: HTMLCanvasElement) =>
  new Promise<Blob | null>((resolve) =>
    canvas.toBlob(resolve, "image/jpeg", FRAME_QUALITY),
  );

/** Past this, a native capture is taken as stuck: a minimised window draws no frames. */
const NATIVE_CAPTURE_TIMEOUT_MS = 3000;

/**
 * The page as the webview's compositor draws it, several times faster than
 * html-to-image; null where the app has no native capture or it stalls.
 */
const captureNatively = async (node: HTMLElement, format: RitualFormat) => {
  const { x, y } = node.getBoundingClientRect();
  const { width, height } = PAGE_SIZE[format];
  // Only what the window shows, at the film's scale, is captured without the webview resizing itself.
  if (
    Math.abs(window.devicePixelRatio - EXPORT_RATIO) > 0.01 ||
    x < 0 ||
    y < 0 ||
    x + width > window.innerWidth ||
    y + height > window.innerHeight
  )
    return null;
  const capture = invoke<ArrayBuffer>("capture_page_region", {
    x,
    y,
    width,
    height,
    quality: Math.round(FRAME_QUALITY * 100),
  });
  const stalled = new Promise<null>((resolve) =>
    window.setTimeout(() => resolve(null), NATIVE_CAPTURE_TIMEOUT_MS),
  );
  const bytes = await Promise.race([capture, stalled]).catch(() => null);
  return bytes && new Blob([bytes], { type: "image/jpeg" });
};

/** Room around the page in the film's layout, for the overlay's controls. */
const FILM_MARGIN = 64;

const endNativeFilm = () => invoke("end_page_film").catch(() => {});

/**
 * Lays the window out at the export's scale and tall enough for the page, once
 * for the whole film. Returns how to undo it, or null without native capture.
 */
export const beginNativeFilm = async (format: RitualFormat) => {
  // A film cut short by a reload may have left its layout behind.
  await endNativeFilm();
  const started = await invoke("begin_page_film", {
    width: Math.max(window.innerWidth, PAGE_SIZE[format].width + FILM_MARGIN),
    height: Math.max(
      window.innerHeight,
      PAGE_SIZE[format].height + FILM_MARGIN,
    ),
    scale: EXPORT_RATIO,
  })
    .then(() => true)
    .catch(() => false);
  return started ? endNativeFilm : null;
};

/** Pictures each frame natively while that works, and with html-to-image from the first time it doesn't. */
export const createFramePicturer = (nativeFilm: boolean) => {
  let native = nativeFilm;
  const picture = async (
    node: HTMLElement,
    format: RitualFormat,
    first: boolean,
  ) => {
    if (native) {
      const frame = await captureNatively(node, format);
      if (frame) return frame;
      native = false;
    }
    return toJpeg(await renderPage(node, format, first));
  };
  return Object.assign(picture, { isNative: () => native });
};

/**
 * Moves every animation on the page to `time`, each counted from the frame it
 * first appeared on, and returns when the last of them that ends has ended.
 */
const seekAnimations = (
  node: HTMLElement,
  born: Map<Animation, number>,
  time: number,
) => {
  let end = 0;
  for (const animation of node.getAnimations({ subtree: true })) {
    const start = born.get(animation) ?? time;
    born.set(animation, start);
    animation.pause();
    animation.currentTime = time - start;
    if (
      animation instanceof CSSAnimation &&
      AMBIENT.has(animation.animationName)
    )
      continue;
    const ends = animation.effect?.getComputedTiming().endTime;
    if (typeof ends === "number" && Number.isFinite(ends))
      end = Math.max(end, start + ends);
  }
  return end;
};

/**
 * Films a page that has just mounted on `clock`, one frame at a time, until
 * its entrance and the hold after it have played. The page is held at its
 * first frame while `settle` waits for its data. `onFrame` gets the page's
 * progress, from 0 to 1, never going back.
 */
export const filmPage = async ({
  node,
  clock,
  format,
  signal,
  settle,
  onFrame,
  picture,
  reel,
}: {
  picture: ReturnType<typeof createFramePicturer>;
  reel: FilmReel;
  node: HTMLElement;
  clock: FilmClock;
  format: RitualFormat;
  signal: AbortSignal;
  settle: () => Promise<void>;
  onFrame: (progress: number) => void;
}) => {
  const born = new Map<Animation, number>();
  seekAnimations(node, born, 0);
  await settle();
  let holdEnd = Number.POSITIVE_INFINITY;
  let progress = 0;
  let last: Blob | null = null;
  for (let time = 0; ; time += FRAME_MS) {
    signal.throwIfAborted();
    flushSync(() => clock.advance(time));
    await nextTask();
    const ends = seekAnimations(node, born, time);
    const until = Math.min(
      MAX_ENTRANCE_MS,
      Math.max(MIN_ENTRANCE_MS, ends, clock.pending() ? time + FRAME_MS : 0),
    );
    if (time >= until) holdEnd = Math.min(holdEnd, time + HOLD_MS);
    // html-to-image is too slow to film the hold: there it repeats the entrance's last frame.
    const frame: Blob | null =
      holdEnd < Number.POSITIVE_INFINITY && last && !picture.isNative()
        ? last
        : await picture(node, format, time === 0);
    if (frame) {
      last = frame;
      await reel.keep(frame);
    }
    progress = Math.max(
      progress,
      Math.min(1, time / Math.min(holdEnd, until + HOLD_MS)),
    );
    onFrame(progress);
    if (time >= holdEnd) return reel.endPage();
  }
};

type Shot = { from: Blob; to?: Blob; mix: number };

/** Every frame of the video: each page as filmed, then a fade from its last frame into the next. */
const filmShots = (pages: Blob[][]) => {
  const shots: Shot[] = [];
  const fadeFrames = Math.round(FADE_MS / FRAME_MS);
  pages.forEach((frames, index) => {
    const last = frames.at(-1);
    if (!last) return;
    for (const from of frames) shots.push({ from, mix: 0 });
    const next = pages.slice(index + 1).find((page) => page.length > 0)?.[0];
    if (!next) return;
    for (let step = 1; step <= fadeFrames; step++)
      shots.push({ from: last, to: next, mix: step / (fadeFrames + 1) });
  });
  return shots;
};

/**
 * Plays the filmed pages back on a canvas at their own pace and records it.
 * Recording runs in real time, so it takes as long as the video.
 */
const recordFilm = async (
  pages: Blob[][],
  signal: AbortSignal,
): Promise<Blob> => {
  const shots = filmShots(pages);
  const first = shots[0];
  if (!first) throw new RuntimeError("No page to record");
  const decoded = new Map<Blob, Promise<ImageBitmap>>();
  const decode = (blob: Blob) => {
    const known = decoded.get(blob);
    if (known) return known;
    const bitmap = createImageBitmap(blob);
    decoded.set(blob, bitmap);
    return bitmap;
  };
  const decodeAhead = (from: number) => {
    for (const shot of shots.slice(from, from + DECODE_AHEAD)) {
      void decode(shot.from);
      if (shot.to) void decode(shot.to);
    }
  };
  const release = (keep: Set<Blob>) => {
    for (const [blob, bitmap] of decoded) {
      if (keep.has(blob)) continue;
      decoded.delete(blob);
      void bitmap.then((image) => image.close());
    }
  };

  const size = await decode(first.from);
  const canvas = document.createElement("canvas");
  canvas.width = size.width;
  canvas.height = size.height;
  const context = canvas.getContext("2d");
  if (!context) throw new RuntimeError("No 2D canvas to record on");
  const draw = async (shot: Shot) => {
    const from = await decode(shot.from);
    const to = shot.to && (await decode(shot.to));
    context.globalAlpha = 1;
    context.drawImage(from, 0, 0, canvas.width, canvas.height);
    if (!to) return;
    context.globalAlpha = shot.mix;
    context.drawImage(to, 0, 0, canvas.width, canvas.height);
  };

  decodeAhead(0);
  await draw(first);
  const total = shots.length * FRAME_MS;
  const recorder = createViewerRecorder(canvas, {
    // Stopped below once the last frame is drawn; this only guards a stuck playback.
    limitMs: total * 2 + 10_000,
    // What vertical video apps take in at 1080x1920; they re-encode it anyway.
    bitsPerSecond: 16_000_000,
    frameRate: 0,
    keyframeEveryMs: 1000,
    mimeTypes: VIDEO_TYPES,
  });
  const recording = recorder.record();
  try {
    const started = performance.now();
    for (const [index, shot] of shots.entries()) {
      signal.throwIfAborted();
      decodeAhead(index + 1);
      await draw(shot);
      recorder.frame();
      release(
        new Set(
          shots
            .slice(index, index + DECODE_AHEAD)
            .flatMap((ahead) =>
              ahead.to ? [ahead.from, ahead.to] : [ahead.from],
            ),
        ),
      );
      // Even when catching up, frames stay apart: the recorder stamps them to the millisecond.
      const due = started + (index + 1) * FRAME_MS - performance.now();
      await new Promise((resolve) =>
        window.setTimeout(resolve, Math.max(MIN_FRAME_GAP_MS, due)),
      );
    }
    recorder.stop();
    return await recording;
  } finally {
    recorder.dispose();
    release(new Set());
  }
};

const FADE_FRAMES = Math.round(FADE_MS / FRAME_MS);

/** Where filmed frames go, page by page, until the video is finished. */
export type FilmReel = {
  keep: (frame: Blob) => Promise<void>;
  /** The page has been filmed: fade its last frame into the next page's first. */
  endPage: () => Promise<void>;
  finish: (signal: AbortSignal) => Promise<Blob>;
  close: () => void;
};

/** Encodes frames as they are filmed, straight into an MP4. */
const encodedReel = (config: VideoEncoderConfig): FilmReel => {
  const encoder = createFilmEncoder(config, FILM_FPS);
  let last: ImageBitmap | null = null;
  let fading = false;
  // Encoding runs behind filming; at most one frame waits, so memory stays flat.
  let encoding = Promise.resolve();
  const queue = async (work: () => Promise<void>) => {
    await encoding;
    encoding = work();
  };
  return {
    keep: (frame) =>
      queue(async () => {
        const image = await createImageBitmap(frame);
        if (fading && last) {
          for (let step = 1; step <= FADE_FRAMES; step++)
            await encoder.frame(last, 1, image, step / (FADE_FRAMES + 1));
          fading = false;
        }
        last?.close();
        last = image;
        await encoder.frame(image);
      }),
    endPage: () =>
      queue(async () => {
        fading = true;
      }),
    finish: async () => {
      await encoding;
      return encoder.finish();
    },
    // A cancelled film still has one frame encoding: close behind it, not under it.
    close: () => {
      void encoding
        .catch(() => {})
        .finally(() => {
          last?.close();
          encoder.close();
        });
    },
  };
};

/** Keeps every frame, then records the video in real time, where the webview can't encode. */
const recordedReel = (): FilmReel => {
  const pages: Blob[][] = [];
  let page: Blob[] = [];
  return {
    keep: async (frame) => {
      page.push(frame);
    },
    endPage: async () => {
      pages.push(page);
      page = [];
    },
    finish: (signal) => recordFilm(pages, signal),
    close: () => {},
  };
};

/** The file extension the film will have, and where its frames should go. */
export const prepareFilm = async (format: RitualFormat) => {
  const encoded = await filmEncoderConfig(format, FILM_FPS);
  return {
    extension: encoded ? "mp4" : videoExtension(),
    createReel: () => (encoded ? encodedReel(encoded) : recordedReel()),
  };
};
