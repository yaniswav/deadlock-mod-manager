import { RuntimeError } from "@deadlock-mods/common/client-errors";
import { ArrayBufferTarget, Muxer } from "mp4-muxer";
import { EXPORT_RATIO, PAGE_SIZE, type RitualFormat } from "./story-export";

const CODEC = "avc1.640028";
// What vertical video apps take in at 1080x1920; they re-encode it anyway.
const BITRATE = 16_000_000;
/** Encoded frames waiting at most, so filming never runs far ahead of the encoder. */
const MAX_QUEUE = 8;
const ACCELERATIONS: HardwareAcceleration[] = [
  "prefer-hardware",
  "no-preference",
];

const encoderConfig = (
  format: RitualFormat,
  fps: number,
  hardwareAcceleration: HardwareAcceleration,
): VideoEncoderConfig => ({
  codec: CODEC,
  width: PAGE_SIZE[format].width * EXPORT_RATIO,
  height: PAGE_SIZE[format].height * EXPORT_RATIO,
  bitrate: BITRATE,
  framerate: fps,
  hardwareAcceleration,
});

/**
 * How this webview can encode the film itself, on the GPU first, then the CPU;
 * null where it can't, and the film is recorded in real time instead.
 */
export const filmEncoderConfig = async (format: RitualFormat, fps: number) => {
  if (!("VideoEncoder" in window)) return null;
  for (const acceleration of ACCELERATIONS) {
    const config = encoderConfig(format, fps, acceleration);
    const { supported } = await VideoEncoder.isConfigSupported(config).catch(
      () => ({ supported: false }),
    );
    if (supported) return config;
  }
  return null;
};

/**
 * An MP4 written frame by frame as the pages are filmed: each frame lasts
 * exactly 1/`fps` s, with a keyframe every second so players can seek cleanly.
 */
export const createFilmEncoder = (config: VideoEncoderConfig, fps: number) => {
  const muxer = new Muxer({
    target: new ArrayBufferTarget(),
    video: {
      codec: "avc",
      width: config.width,
      height: config.height,
      frameRate: fps,
    },
    fastStart: "in-memory",
  });
  let failure: DOMException | null = null;
  const encoder = new VideoEncoder({
    output: (chunk, meta) => muxer.addVideoChunk(chunk, meta),
    error: (error) => {
      failure = error;
    },
  });
  encoder.configure(config);
  const canvas = document.createElement("canvas");
  canvas.width = config.width;
  canvas.height = config.height;
  const context = canvas.getContext("2d");
  if (!context) throw new RuntimeError("No 2D canvas to encode from");
  let count = 0;

  const drained = () =>
    new Promise<void>((resolve) =>
      encoder.addEventListener("dequeue", () => resolve(), { once: true }),
    );

  /** Encodes whatever is on the canvas as the next frame. */
  const encode = async () => {
    if (failure) throw failure;
    while (encoder.encodeQueueSize > MAX_QUEUE) await drained();
    const frame = new VideoFrame(canvas, {
      timestamp: Math.round((count * 1_000_000) / fps),
      duration: Math.round(1_000_000 / fps),
    });
    encoder.encode(frame, { keyFrame: count % fps === 0 });
    frame.close();
    count++;
  };

  return {
    /** Draws `image`, faded over by `over` at `mix`, and encodes it `times` times. */
    async frame(image: ImageBitmap, times = 1, over?: ImageBitmap, mix = 0) {
      context.globalAlpha = 1;
      context.drawImage(image, 0, 0, canvas.width, canvas.height);
      if (over) {
        context.globalAlpha = mix;
        context.drawImage(over, 0, 0, canvas.width, canvas.height);
      }
      for (let index = 0; index < times; index++) await encode();
    },
    async finish(): Promise<Blob> {
      await encoder.flush();
      if (failure) throw failure;
      encoder.close();
      muxer.finalize();
      return new Blob([muxer.target.buffer], { type: "video/mp4" });
    },
    close() {
      if (encoder.state !== "closed") encoder.close();
    },
  };
};
