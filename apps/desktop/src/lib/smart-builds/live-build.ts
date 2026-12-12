import { create } from "zustand";
import type { LiveScoreboardPlayer } from "@/types/generated/LiveScoreboardPlayer";

const ENEMY_COUNT = 6;

/** Once every enemy is known and the match clock runs, the build stops following the board. */
export const shouldFreeze = (
  enemyIds: readonly number[],
  clockSeconds: number | null,
): boolean =>
  enemyIds.length >= ENEMY_COUNT && clockSeconds !== null && clockSeconds > 0;

/** Manual mode's stand-in for a match id: a new hero or enemy team is a new match. */
export const manualMatchKey = (heroId: number, enemyIds: readonly number[]) =>
  `manual:${heroId}:${enemyIds.join(",")}`;

const THREAT_COUNT = 3;

/** The enemies doing best as the top bar shows them: kills first, then souls. */
export const topThreats = (
  enemies: readonly LiveScoreboardPlayer[],
): LiveScoreboardPlayer[] =>
  [...enemies]
    .sort(
      (a, b) =>
        (b.kills ?? -1) - (a.kills ?? -1) || (b.souls ?? -1) - (a.souls ?? -1),
    )
    .slice(0, THREAT_COUNT);

type LiveBuildState = {
  matchId: string | null;
  buildId: number | null;
  frozen: boolean;
  /** Items the player ticked as bought, when the bridge cannot tell. */
  owned: number[];
  choose: (buildId: number) => void;
  sync: (matchId: string, pickedId: number | null, freeze: boolean) => void;
  toggleOwned: (itemId: number) => void;
};

/** The live match's build and owned items for this app session. Never persisted. */
export const useLiveBuild = create<LiveBuildState>()((set) => ({
  matchId: null,
  buildId: null,
  frozen: false,
  owned: [],
  choose: (buildId) => set({ buildId, frozen: true }),
  sync: (matchId, pickedId, freeze) =>
    set((state) => {
      if (state.matchId !== matchId) {
        return { matchId, buildId: pickedId, frozen: freeze, owned: [] };
      }
      if (state.frozen) return state;
      return { buildId: pickedId, frozen: freeze };
    }),
  toggleOwned: (itemId) =>
    set((state) => ({
      owned: state.owned.includes(itemId)
        ? state.owned.filter((id) => id !== itemId)
        : [...state.owned, itemId],
    })),
}));
