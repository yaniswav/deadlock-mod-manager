import { useContext, useEffect, useState } from "react";
import { cn } from "@/lib/utils";
import {
  RitualClockContext,
  RitualFormatContext,
  RitualStatic,
  type RitualVars,
} from "./ritual-motion";

const ORBS = 36;
const MOUTH = { x: 330, y: 205 };

/** When each soul leaves and how long it flies; fixed, so the page and the urn agree. */
const SCHEDULE = Array.from({ length: ORBS }, (_, orb) => {
  const delay = 250 + orb * 55 + ((orb * 37) % 40);
  const flight = 800 + ((orb * 53) % 300);
  const fromLeft = orb % 3 === 0;
  const start = fromLeft
    ? { x: 60 + ((orb * 29) % 80), y: 260 + ((orb * 71) % 260) }
    : { x: 140 + ((orb * 61) % 380), y: 545 + ((orb * 17) % 30) };
  const control = {
    x: (start.x + MOUTH.x) / 2 + ((orb * 23) % 60) - 30,
    y: Math.min(start.y, MOUTH.y) - 90 - ((orb * 13) % 60),
  };
  return {
    delay,
    flight,
    arrival: delay + flight,
    path: `M${start.x},${start.y} Q${control.x},${control.y} ${MOUTH.x},${MOUTH.y}`,
  };
});

const ARRIVALS = SCHEDULE.map((orb) => orb.arrival).sort((a, b) => a - b);

/** The moment the last soul lands, for whatever waits on the payoff. */
export const URN_FILLED_MS = ARRIVALS.at(-1) ?? 0;

/** How many souls have reached the urn since the page opened: the count only moves when one lands. */
export const useSoulsLanded = () => {
  const frozen = useContext(RitualStatic);
  const clock = useContext(RitualClockContext);
  const [landed, setLanded] = useState(frozen ? ORBS : 0);
  useEffect(() => {
    if (
      frozen ||
      (!clock.filming &&
        window.matchMedia("(prefers-reduced-motion: reduce)").matches)
    ) {
      setLanded(ORBS);
      return;
    }
    const start = clock.now();
    let frame = 0;
    const tick = (now: number) => {
      const elapsed = now - start;
      const count = ARRIVALS.filter((arrival) => arrival <= elapsed).length;
      setLanded(count);
      if (count < ORBS) frame = clock.frame(tick);
    };
    frame = clock.frame(tick);
    return () => clock.cancelFrame(frame);
  }, [frozen, clock]);
  return { landed, share: landed / ORBS, full: landed === ORBS };
};

const URN =
  "M282,200 L378,200 L368,225 C430,240 438,290 435,320 C432,370 395,405 360,420 L364,440 L400,462 L400,472 L260,472 L260,462 L296,440 L300,420 C265,405 228,370 225,320 C222,290 230,240 292,225 Z";
const URN_TOP = 205;
const URN_BOTTOM = 472;

/** A deco urn filling with the souls that fly into it. Drawn at the art panel's own size. */
export const SoulUrn = () => {
  const { share, full } = useSoulsLanded();
  const tall = useContext(RitualFormatContext) === "tall";
  const level = URN_BOTTOM - share * (URN_BOTTOM - URN_TOP);
  return (
    <div
      aria-hidden
      className={cn("absolute inset-0", tall && "origin-top scale-[0.8]")}>
      <svg
        className={cn(
          "absolute top-0 left-0 transition-[filter] duration-700",
          full && "drop-shadow-[0_0_24px_oklch(0.88_0.11_205/0.75)]",
        )}
        height={540}
        viewBox='0 0 538 540'
        width={538}>
        <defs>
          <clipPath id='ritual-urn'>
            <path d={URN} />
          </clipPath>
          <linearGradient id='ritual-urn-souls' x1='0' x2='0' y1='0' y2='1'>
            <stop offset='0' stopColor='oklch(0.95 0.08 205)' />
            <stop offset='1' stopColor='oklch(0.6 0.12 225)' />
          </linearGradient>
        </defs>
        <path d={URN} fill='oklch(0.14 0.02 240 / 0.85)' />
        <g clipPath='url(#ritual-urn)'>
          <rect
            className='transition-[y] duration-300 ease-out'
            fill='url(#ritual-urn-souls)'
            height={URN_BOTTOM - level}
            opacity={0.9}
            width={538}
            x={0}
            y={level}
          />
        </g>
        <path
          d={URN}
          fill='none'
          stroke='hsl(var(--primary))'
          strokeWidth={1.5}
        />
        <path
          d='M232,280 L428,280 M228,360 L432,360'
          stroke='hsl(var(--primary))'
          strokeOpacity={0.55}
        />
        <path
          d='M330,280 L345,295 L330,310 L315,295 Z'
          fill='hsl(var(--primary))'
          opacity={0.8}
        />
      </svg>
      {SCHEDULE.map((orb) => {
        const style: RitualVars = {
          offsetPath: `path("${orb.path}")`,
          "--d": `${orb.delay}ms`,
          "--flight": `${orb.flight}ms`,
        };
        return (
          <span
            className='ritual-orb absolute top-0 left-0 size-2 rounded-full bg-[oklch(0.95_0.08_205)] shadow-[0_0_10px_3px_oklch(0.85_0.12_205/0.7)]'
            key={orb.path}
            style={style}
          />
        );
      })}
    </div>
  );
};
