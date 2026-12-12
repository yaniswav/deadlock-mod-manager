import type { StateCreator } from "zustand";

export type CompanionCard = "build" | "nextBuy";
type CompanionAnswers = Partial<Record<CompanionCard, boolean>>;

/** How many matches keep their "was it useful?" answers. */
export const COMPANION_RATED_MATCHES = 50;

export type CompanionState = {
  /** Whether a live match shows the counter-build and next-buy cards. */
  companionLiveCards: boolean;
  setCompanionLiveCards: (enabled: boolean) => void;
  /** "Was it useful?" answers by match id, kept on this machine only. */
  companionUseful: Record<string, CompanionAnswers>;
  /** Records that the live cards showed in a match, so the match can ask about them. */
  noteCompanionMatch: (matchId: string) => void;
  rateCompanion: (
    matchId: string,
    card: CompanionCard,
    useful: boolean,
  ) => void;
};

/** The answers with `matchId` moved last, keeping only the newest matches. */
const withMatch = (
  useful: Record<string, CompanionAnswers>,
  matchId: string,
  answers: CompanionAnswers,
) =>
  Object.fromEntries(
    [
      ...Object.entries(useful).filter(([id]) => id !== matchId),
      [matchId, answers],
    ].slice(-COMPANION_RATED_MATCHES),
  );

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

  noteCompanionMatch: (matchId) =>
    set((state) =>
      matchId in state.companionUseful
        ? state
        : { companionUseful: withMatch(state.companionUseful, matchId, {}) },
    ),

  rateCompanion: (matchId, card, useful) =>
    set((state) => ({
      companionUseful: withMatch(state.companionUseful, matchId, {
        ...state.companionUseful[matchId],
        [card]: useful,
      }),
    })),
});
