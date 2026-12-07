import {
  type CSSProperties,
  createContext,
  type ReactNode,
  useContext,
  useEffect,
  useState,
} from "react";
import { cn } from "@/lib/utils";

/** True while a page renders for an export: it shows its finished state. */
export const RitualStatic = createContext(false);

/** Inline styles that also set the animation's custom properties. */
export type RitualVars = CSSProperties & Record<`--${string}`, string>;

const delayStyle = (delay: number): RitualVars => ({ "--d": `${delay}ms` });

/** A reveal: a curtain pulled across (`wipe`) or a rise out of a blur (`rise`). */
export const Reveal = ({
  kind = "rise",
  as: Tag = "div",
  delay = 0,
  className,
  children,
}: {
  kind?: "wipe" | "rise";
  as?: "div" | "li";
  delay?: number;
  className?: string;
  children: ReactNode;
}) => (
  <Tag
    className={cn(kind === "wipe" ? "ritual-wipe" : "ritual-rise", className)}
    style={delayStyle(delay)}>
    {children}
  </Tag>
);

const easeOutQuart = (t: number) => 1 - (1 - t) ** 4;

/** A number counting up to its value once the page opens. */
export const CountUp = ({
  value,
  format = (n) => String(Math.round(n)),
  delay = 0,
  duration = 1400,
}: {
  value: number;
  format?: (value: number) => string;
  delay?: number;
  duration?: number;
}) => {
  const frozen = useContext(RitualStatic);
  const [shown, setShown] = useState(frozen ? value : 0);
  useEffect(() => {
    if (
      frozen ||
      window.matchMedia("(prefers-reduced-motion: reduce)").matches
    ) {
      setShown(value);
      return;
    }
    let frame = 0;
    const start = performance.now() + delay;
    const tick = (now: number) => {
      const t = Math.min(1, Math.max(0, (now - start) / duration));
      setShown(value * easeOutQuart(t));
      if (t < 1) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [value, delay, duration, frozen]);
  return <>{format(shown)}</>;
};

// Fixed positions, so every render and every export draws the same souls.
const SOULS = Array.from({ length: 14 }, (_, index) => ({
  left: (index * 37) % 100,
  size: 3 + ((index * 7) % 5),
  delay: (index * 613) % 6000,
  life: 5200 + ((index * 911) % 3600),
  sway: ((index * 29) % 60) - 30,
}));

const soulStyle = (soul: (typeof SOULS)[number]): RitualVars => ({
  left: `${soul.left}%`,
  width: soul.size,
  height: soul.size,
  "--d": `${soul.delay}ms`,
  "--life": `${soul.life}ms`,
  "--sway": `${soul.sway}px`,
});

/** Souls drifting up the page, the currency of the whole year. */
export const Souls = () => (
  <div
    aria-hidden
    className='pointer-events-none absolute inset-0 overflow-hidden'>
    {SOULS.map((soul) => (
      <span
        className='ritual-soul absolute bottom-[-12px] rounded-full bg-[oklch(0.9_0.12_85)] shadow-[0_0_10px_3px_oklch(0.85_0.14_80/0.55)]'
        key={`${soul.left}-${soul.delay}`}
        style={soulStyle(soul)}
      />
    ))}
  </div>
);
