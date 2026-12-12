import type { StateCreator } from "zustand";

type CompanionCard = "build" | "nextBuy";

/** How many matches keep their "was it useful?" answers. */
export const COMPANION_RATED_MATCHES = 50;

export type CompanionState = {
  /** Whether a live match shows the counter-build and next-buy cards. */
  companionLiveCards: boolean;
  setCompanionLiveCards: (enabled: boolean) => void;
  /** "Was it useful?" answers by match id, kept on this machine only. */
  companionUseful: Record<string, Partial<Record<CompanionCard, boolean>>>;
  rateCompanion: (
    matchId: string,
    card: CompanionCard,
    useful: boolean,
  ) => void;
};

export const companionDeepMergeKeys =
  [] as const satisfies readonly (keyof CompanionState)[];

export const createCompanionSlice: StateCreator<
  CompanionState,
  [],
  [],
  CompanionState
> = (set) => ({
  companionLiveCards: true,
  companionUseful: {},

  setCompanionLiveCards: (enabled) => set({ companionLiveCards: enabled }),

  rateCompanion: (matchId, card, useful) =>
    set((state) => {
      const others = Object.entries(state.companionUseful).filter(
        ([id]) => id !== matchId,
      );
      const rated = { ...state.companionUseful[matchId], [card]: useful };
      return {
        companionUseful: Object.fromEntries(
          [...others, [matchId, rated]].slice(-COMPANION_RATED_MATCHES),
        ),
      };
    }),
});
