import type { OverlayMomentKind, OverlayPhase } from "./types";

// The top bar refreshes assists in batches, so they land late and several at once.
const REAL_ASSIST_MOMENTS = false;

export const MULTI_KILL_WINDOW_MS = 10_000;

/** The local player's side of the match at `at` (epoch ms). */
export type MomentFrame = {
  phase: OverlayPhase;
  kills: number | null;
  deaths: number | null;
  assists: number | null;
  at: number;
};

/** The last frame, with kills at their match high, plus the kills in the current multi-kill window. */
export type MomentTrack = MomentFrame & { run: number; lastKillAt: number };

export type MomentDraft = { kind: OverlayMomentKind; count: number | null };

type MomentStep = { track: MomentTrack; moments: MomentDraft[] };

const riseOf = (before: number | null, after: number | null) =>
  before !== null && after !== null && after > before ? after - before : 0;

/** The moments between two frames, most important first, and the track for the next call. */
export const nextMoments = (
  track: MomentTrack | null,
  frame: MomentFrame,
  assistsTrusted = REAL_ASSIST_MOMENTS,
): MomentStep => {
  if (track === null) {
    return {
      track: { ...frame, run: 0, lastKillAt: Number.NEGATIVE_INFINITY },
      moments: [],
    };
  }
  const moments: MomentDraft[] = [];
  const inMatch = track.phase === "match" && frame.phase === "match";
  const killed = inMatch ? riseOf(track.kills, frame.kills) : 0;
  const run =
    killed === 0
      ? track.run
      : frame.at - track.lastKillAt <= MULTI_KILL_WINDOW_MS
        ? track.run + killed
        : killed;

  if (track.phase === "match" && frame.phase === "postgame") {
    moments.push({ kind: "matchEnd", count: null });
  }
  if (track.phase === "loading" && frame.phase === "match") {
    moments.push({ kind: "matchStart", count: null });
  }
  if (inMatch && riseOf(track.deaths, frame.deaths) > 0) {
    moments.push({ kind: "death", count: frame.deaths });
  }
  if (killed > 0) {
    moments.push(
      run >= 2
        ? { kind: "multiKill", count: run }
        : { kind: "kill", count: frame.kills },
    );
  }
  if (assistsTrusted && inMatch && riseOf(track.assists, frame.assists) > 0) {
    moments.push({ kind: "assist", count: frame.assists });
  }
  return {
    track: {
      ...frame,
      // A dip mid-match keeps the high mark, so its recovery is no new kill.
      kills:
        inMatch && frame.kills !== null && track.kills !== null
          ? Math.max(track.kills, frame.kills)
          : frame.kills,
      run,
      lastKillAt: killed > 0 ? frame.at : track.lastKillAt,
    },
    moments,
  };
};
