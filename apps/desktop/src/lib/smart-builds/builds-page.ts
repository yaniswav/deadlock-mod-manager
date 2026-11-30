import { create } from "zustand";
import type { BuildSelection } from "@/lib/smart-builds/live-prefill";
import { DEFAULT_RANK_RANGE } from "@/lib/smart-builds/match-advice";
import type { RankRange } from "@/lib/stats/party";

type BuildsPageState = BuildSelection & { rankRange: RankRange };

/** The Builds page's picks for the rest of the app session. Never persisted. */
export const useBuildsPage = create<BuildsPageState>()(() => ({
  heroId: null,
  enemyIds: [],
  rankRange: DEFAULT_RANK_RANGE,
}));
