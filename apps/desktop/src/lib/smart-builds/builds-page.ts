import { create } from "zustand";
import type { BuildSelection } from "@/lib/smart-builds/live-prefill";
import { DEFAULT_RANK_RANGE } from "@/lib/smart-builds/match-advice";
import { MAX_PARTY_SIZE, type RankRange } from "@/lib/stats/party";

type BuildsPageState = BuildSelection & {
  rankRange: RankRange;
  toggleHero: (id: number) => void;
  toggleEnemy: (id: number) => void;
  setRankRange: (range: RankRange) => void;
  fill: (selection: BuildSelection) => void;
};

/** The Builds page's picks for the rest of the app session. Never persisted. */
export const useBuildsPage = create<BuildsPageState>()((set) => ({
  heroId: null,
  enemyIds: [],
  rankRange: DEFAULT_RANK_RANGE,
  toggleHero: (id) =>
    set((state) => ({
      heroId: id === state.heroId ? null : id,
      enemyIds: state.enemyIds.filter((enemyId) => enemyId !== id),
    })),
  toggleEnemy: (id) =>
    set((state) => {
      if (id === state.heroId) return state;
      if (state.enemyIds.includes(id)) {
        return {
          enemyIds: state.enemyIds.filter((enemyId) => enemyId !== id),
        };
      }
      return state.enemyIds.length < MAX_PARTY_SIZE
        ? { enemyIds: [...state.enemyIds, id] }
        : state;
    }),
  setRankRange: (rankRange) => set({ rankRange }),
  fill: ({ heroId, enemyIds }) => set({ heroId, enemyIds }),
}));
