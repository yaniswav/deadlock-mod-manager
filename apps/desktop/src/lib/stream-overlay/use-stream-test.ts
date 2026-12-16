import { create } from "zustand";
import { TEST_MOMENTS, testAllowed } from "./stream-test";
import { showStreamMoment } from "./use-stream-moment";
import type { OverlayPhase, OverlayTest, OverlayTestKind } from "./types";

const TEST_MS = 20_000;
const TEST_VOTE_MS = 30_000;

/** The sample event the overlay shows now; never persisted, never part of real data. */
export const useStreamTest = create<{ test: OverlayTest | null }>()(() => ({
  test: null,
}));

/** Starts a test unless it would cover a real match or vote; returns whether it started. */
export const startStreamTest = (
  kind: OverlayTestKind,
  real: { phase: OverlayPhase; voteOpen: boolean },
) => {
  if (!testAllowed(kind, real)) return false;
  const now = Date.now();
  const test = {
    id: String(now),
    kind,
    until: now + (kind === "vote" ? TEST_VOTE_MS : TEST_MS),
  };
  useStreamTest.setState({ test });
  const moment = TEST_MOMENTS[kind];
  if (moment) showStreamMoment({ kind: moment, count: null });
  setTimeout(() => {
    if (useStreamTest.getState().test?.id === test.id)
      useStreamTest.setState({ test: null });
  }, test.until - now);
  return true;
};
