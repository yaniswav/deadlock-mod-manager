import { z } from "zod";
import {
  BACKDROP_MOTIONS,
  BACKDROP_PATTERNS,
  BACKDROP_PRESETS,
  clampBackdrop,
  HEX_COLOR,
} from "./overlay-style";
import type { OverlayBackdrop } from "./types";

const backdropCodeSchema = z.object({
  preset: z.enum(BACKDROP_PRESETS),
  custom: z.object({
    pattern: z.enum(BACKDROP_PATTERNS),
    color: z.string().regex(HEX_COLOR),
  }),
  frame: z.boolean(),
  motion: z.enum(BACKDROP_MOTIONS),
});

/** A background as a code streamers can paste to each other: base64 JSON, ASCII only. */
export const encodeBackdropCode = (backdrop: OverlayBackdrop): string =>
  btoa(JSON.stringify(clampBackdrop(backdrop)));

/** The background a pasted code holds, or null when it is not a valid code. */
export const decodeBackdropCode = (code: string): OverlayBackdrop | null => {
  try {
    const parsed = backdropCodeSchema.safeParse(JSON.parse(atob(code.trim())));
    return parsed.success ? clampBackdrop(parsed.data) : null;
  } catch {
    return null;
  }
};
