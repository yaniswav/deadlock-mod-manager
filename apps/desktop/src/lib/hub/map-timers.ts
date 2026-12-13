/**
 * Public spawn times anyone can keep with a stopwatch: only the match clock
 * goes in, never what happened on the map. Source: deadlock.wiki/Timers
 * (read 2026-11-29); bridge buffs confirmed every 5 min on the clock.
 */
const TIMERS = [
  { id: "powerups", firstAt: 300, every: 300 },
  // A carried urn delays the next one, so this is the earliest it can come.
  { id: "urn", firstAt: 600, every: 300 },
  { id: "smallCamps", firstAt: 120 },
  { id: "snacks", firstAt: 150 },
  { id: "crates", firstAt: 180 },
  { id: "mediumCamps", firstAt: 300 },
  { id: "largeCamps", firstAt: 480 },
  { id: "sinners", firstAt: 480 },
] as const;

type MapTimerId = (typeof TIMERS)[number]["id"];

export interface MapTimer {
  id: MapTimerId;
  inSeconds: number;
}

const nextAt = (
  timer: { firstAt: number; every?: number },
  clock: number,
): number | null => {
  if (clock < timer.firstAt) return timer.firstAt;
  if (timer.every === undefined) return null;
  return (
    timer.firstAt +
    (Math.floor((clock - timer.firstAt) / timer.every) + 1) * timer.every
  );
};

/** The timers still to come at `clock` (seconds), soonest first. */
export const nextTimers = (clock: number): MapTimer[] =>
  TIMERS.flatMap((timer) => {
    const at = nextAt(timer, clock);
    return at === null ? [] : [{ id: timer.id, inSeconds: at - clock }];
  }).sort((a, b) => a.inSeconds - b.inSeconds);
