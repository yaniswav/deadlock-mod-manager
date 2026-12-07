import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

interface RitualChapterProps {
  /** The lane objective that falls to open this chapter. */
  objective: string;
  title: string;
  subtitle?: string;
  /** The Patron closes the lane: its marker is the largest. */
  last?: boolean;
  children: ReactNode;
}

/** One objective on the lane: a marker on the spine, then what it revealed. */
export const RitualChapter = ({
  objective,
  title,
  subtitle,
  last = false,
  children,
}: RitualChapterProps) => (
  <section className='relative grid grid-cols-[56px_minmax(0,1fr)] gap-x-6 pb-16 motion-safe:fade-in motion-safe:slide-in-from-bottom-4 motion-safe:animate-in motion-safe:duration-700'>
    <div aria-hidden className='relative flex justify-center'>
      {!last && (
        <span className='absolute top-6 bottom-[-4rem] w-px bg-gradient-to-b from-primary/70 via-primary/25 to-primary/10' />
      )}
      <span
        className={cn(
          "relative mt-1.5 rotate-45 border border-primary bg-background shadow-[0_0_18px_-2px_hsl(var(--primary)/0.6)]",
          last ? "size-6 bg-primary/20" : "size-4",
        )}
      />
    </div>
    <div className='flex min-w-0 flex-col gap-5'>
      <header className='flex flex-col gap-1'>
        <span className='font-semibold text-[11px] text-primary uppercase tracking-[0.3em]'>
          {objective}
        </span>
        <h2 className='font-bold font-primary text-4xl leading-none'>
          {title}
        </h2>
        {subtitle && <p className='text-muted-foreground'>{subtitle}</p>}
      </header>
      {children}
    </div>
  </section>
);
