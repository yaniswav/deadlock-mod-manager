import {
  TIKTOK_GAME_BOTTOM,
  TIKTOK_GAME_TOP,
} from "@/lib/stream-overlay/constants";
import type { OverlayBackdropView } from "@/lib/stream-overlay/types";
import { cn } from "@/lib/utils";
import { StreamBackdropNightStreetArt } from "./stream-backdrop-night-street-art";
import { StreamBackdropPalaceArt } from "./stream-backdrop-palace-art";
import { StreamBackdropRaysArt } from "./stream-backdrop-rays-art";

// The page's canvas units (overlay.js drawBackdrop): 1080 wide, the game a 16:9 band.
const WIDTH = 1080;
const HEIGHT = 1920;
const TOP = (TIKTOK_GAME_TOP / 100) * HEIGHT;
const BOTTOM = (TIKTOK_GAME_BOTTOM / 100) * HEIGHT;
const RAIL = { "night-street": 34, palace: 28, rays: 22, plain: 22 };
const RAIL_BULBS = Array.from({ length: 20 }, (_, i) => 27 + i * 54);

type StreamBackdropSwatchProps = {
  look: Pick<OverlayBackdropView, "pattern" | "color">;
  accent: string;
  frame: boolean;
  className?: string;
};

/** A 9:16 thumbnail of a background around DMM's game band, after the page's own scenes. */
export const StreamBackdropSwatch = ({
  look,
  accent,
  frame,
  className,
}: StreamBackdropSwatchProps) => {
  const color = look.color ?? accent;
  const rail = RAIL[look.pattern];
  return (
    <svg
      aria-hidden
      className={cn("block aspect-[9/16] w-full", className)}
      preserveAspectRatio='none'
      viewBox={`0 0 ${WIDTH} ${HEIGHT}`}>
      <rect fill='#110e0a' height={HEIGHT} width={WIDTH} />
      {look.pattern === "night-street" && (
        <StreamBackdropNightStreetArt
          bottom={BOTTOM}
          color={color}
          height={HEIGHT}
          top={TOP}
        />
      )}
      {look.pattern === "palace" && (
        <StreamBackdropPalaceArt
          bottom={BOTTOM}
          color={color}
          height={HEIGHT}
        />
      )}
      {look.pattern === "rays" && (
        <StreamBackdropRaysArt bottom={BOTTOM} color={color} top={TOP} />
      )}
      <rect fill='#2a2620' height={BOTTOM - TOP} width={WIDTH} y={TOP} />
      {frame &&
        [TOP - rail, BOTTOM].map((y) => (
          <g key={y}>
            <rect fill='#040408' height={rail} width={WIDTH} y={y} />
            {look.pattern === "night-street" &&
              // The page stops the bottom rail left of TikTok's button column.
              RAIL_BULBS.filter((x) => y !== BOTTOM || x <= 900).map((x) => (
                <circle
                  cx={x}
                  cy={y === BOTTOM ? y + 22 : y + 12}
                  fill='#f6ecd2'
                  key={x}
                  r={10}
                />
              ))}
            <rect
              fill={color}
              height={12}
              width={WIDTH}
              y={y === BOTTOM ? y : y + rail - 12}
            />
            <rect fill={color} height={rail + 12} width={18} y={y - 6} />
            <rect
              fill={color}
              height={rail + 12}
              width={18}
              x={WIDTH - 18}
              y={y - 6}
            />
          </g>
        ))}
    </svg>
  );
};
