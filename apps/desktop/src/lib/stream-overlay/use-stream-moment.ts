import { create } from "zustand";
import type { MomentDraft } from "./moments";
import type { OverlayMoment } from "./types";

// keep in sync with the .moment animation in overlay.css
const MOMENT_MS = 4_500;

/** The banner the live widget shows now; never persisted. */
export const useStreamMoment = create<{ moment: OverlayMoment | null }>()(
  () => ({ moment: null }),
);

/** Shows a moment, replacing any still on screen. */
export const showStreamMoment = ({ kind, count }: MomentDraft) => {
  const now = Date.now();
  const moment = { id: String(now), kind, count, until: now + MOMENT_MS };
  useStreamMoment.setState({ moment });
  setTimeout(() => {
    if (useStreamMoment.getState().moment?.id === moment.id)
      useStreamMoment.setState({ moment: null });
  }, MOMENT_MS);
};
