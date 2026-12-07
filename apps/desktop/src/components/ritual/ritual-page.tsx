import type { ReactNode, Ref } from "react";
import { PAGE_HEIGHT, PAGE_WIDTH } from "@/lib/ritual/story-export";
import { cn } from "@/lib/utils";
import { type RitualVars, Souls } from "./ritual-motion";

/** Each stretch of the lane has its own colour; none of them is the reference's purple. */
const RITUAL_TONES = {
  opening: "oklch(0.17 0.014 70)",
  guardian: "oklch(0.27 0.055 195)",
  walker: "oklch(0.25 0.08 25)",
  baseGuardian: "oklch(0.29 0.085 52)",
  shrines: "oklch(0.21 0.035 235)",
  patron: "oklch(0.2 0.032 85)",
} as const satisfies Record<string, string>;

export type RitualTone = keyof typeof RITUAL_TONES;

interface RitualPageProps {
  index: number;
  count: number;
  tone: RitualTone;
  /** The lane objective this page stands for; the opening page has none. */
  objective: string | null;
  backdrop?: string;
  children: ReactNode;
  ref?: Ref<HTMLDivElement>;
}

/** The lane across the top: drawn up to the page shown, its markers lit. */
const LaneProgress = ({ index, count }: { index: number; count: number }) => {
  const reached = index / Math.max(1, count - 1);
  return (
    <div
      aria-hidden
      className='relative mx-5 mt-5 flex h-3 items-center justify-between'>
      <span className='absolute inset-x-0 top-1/2 h-px bg-[oklch(0.92_0.03_85/0.18)]' />
      <span
        className='ritual-draw absolute top-1/2 left-0 h-px bg-primary'
        style={{ width: `${reached * 100}%` }}
      />
      {Array.from({ length: count }, (_, marker) => {
        const style: RitualVars = { "--d": `${marker * 40}ms` };
        return (
          <span
            className={cn(
              "relative size-1.5 rotate-45 bg-[oklch(0.92_0.03_85/0.3)]",
              marker <= index && "ritual-ignite bg-primary",
              marker === index &&
                "size-2.5 shadow-[0_0_10px_2px_hsl(var(--primary)/0.75)]",
            )}
            key={marker}
            style={style}
          />
        );
      })}
    </div>
  );
};

/** A 360x640 story page: its colour, the hero art drifting in, souls rising, the lane on top. */
export const RitualPage = ({
  index,
  count,
  tone,
  objective,
  backdrop,
  children,
  ref,
}: RitualPageProps) => (
  <div
    className='relative isolate flex shrink-0 flex-col overflow-hidden text-[oklch(0.95_0.02_85)]'
    ref={ref}
    style={{
      width: PAGE_WIDTH,
      height: PAGE_HEIGHT,
      backgroundColor: RITUAL_TONES[tone],
    }}>
    {backdrop && (
      <div
        aria-hidden
        className='ritual-drift absolute inset-0 -z-10 bg-cover bg-top opacity-60 [mask-image:linear-gradient(to_bottom,#000_35%,transparent_80%)]'
        style={{ backgroundImage: `url(${backdrop})` }}
      />
    )}
    <div
      aria-hidden
      className='absolute inset-0 -z-10 bg-[radial-gradient(120%_70%_at_50%_110%,oklch(0.85_0.13_80/0.22),transparent_60%)]'
    />
    <Souls />
    <div className='absolute inset-2.5 rounded-[3px] border border-[oklch(0.85_0.09_85/0.28)]' />
    <div className='relative'>
      <LaneProgress count={count} index={index} />
      {objective && (
        <p className='ritual-rise mt-3.5 px-7 font-semibold text-[10px] text-primary uppercase tracking-[0.4em]'>
          {objective}
        </p>
      )}
    </div>
    <div className='relative flex min-h-0 flex-1 flex-col px-7 pt-3 pb-9'>
      {children}
    </div>
  </div>
);
