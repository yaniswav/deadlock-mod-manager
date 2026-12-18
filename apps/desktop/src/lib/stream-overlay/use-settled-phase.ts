import { useEffect, useRef, useState } from "react";
import { phaseSettleDelay } from "./auto-vote";
import type { OverlayPhase } from "./types";

/** The phase, holding "match" for `graceMs` while the lobby is gone mid-match. */
export const useSettledPhase = (next: OverlayPhase, graceMs: number) => {
  const [settled, setSettled] = useState(next);
  const latest = useRef(next);
  useEffect(() => {
    latest.current = next;
  }, [next]);
  const delay = phaseSettleDelay(settled, next, graceMs);
  if (delay === 0 && settled !== next) setSettled(next);
  // Keyed on the delay alone, so menu <-> queue during the hold doesn't restart it.
  useEffect(() => {
    if (delay === 0) return;
    const timer = setTimeout(() => setSettled(latest.current), delay);
    return () => clearTimeout(timer);
  }, [delay]);
  return delay === 0 ? next : settled;
};
