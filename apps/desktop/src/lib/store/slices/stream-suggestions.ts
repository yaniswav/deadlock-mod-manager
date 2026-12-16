import type { StateCreator } from "zustand";
import {
  libraryStatuses,
  type StreamSuggestion,
  queueDenial,
} from "@/lib/stream-overlay/suggestion-rules";
import {
  recordSuggestionAsk,
  type SuggestionAsks,
} from "@/lib/stream-overlay/suggestion-asks";
import type { LocalMod, ModFileTree } from "@/types/mods";

export type StreamSuggestionsState = {
  /** Skins chat suggested with `!suggest`; NSFW mods never get in. */
  streamSuggestions: StreamSuggestion[];
  streamSuggestionsAutoApprove: boolean;
  /** Per remote id, how often chat asked for it; outlives Clear. */
  streamSuggestionAsks: SuggestionAsks;
  recordStreamSuggestionAsk: (remoteId: string, at: number) => void;
  /** Per remote id, the VPKs the streamer picked for a skin that ships several. */
  streamSkinFileChoices: Record<string, ModFileTree>;
  setStreamSkinFileChoice: (remoteId: string, tree: ModFileTree) => void;
  /** Ignored for a mod already queued or in the library, or while 10 are open. */
  addStreamSuggestion: (suggestion: StreamSuggestion) => void;
  setStreamSuggestionStatus: (
    remoteId: string,
    status: StreamSuggestion["status"],
  ) => void;
  dropStreamSuggestions: (remoteIds: readonly string[]) => void;
  setStreamSuggestionsAutoApprove: (enabled: boolean) => void;
};

export const createStreamSuggestionsSlice: StateCreator<
  StreamSuggestionsState & {
    localMods: readonly Pick<LocalMod, "remoteId" | "status">[];
  },
  [],
  [],
  StreamSuggestionsState
> = (set) => ({
  streamSuggestions: [],
  streamSuggestionsAutoApprove: false,
  streamSuggestionAsks: {},
  streamSkinFileChoices: {},

  addStreamSuggestion: (suggestion) =>
    set((state) =>
      queueDenial(
        {
          queue: state.streamSuggestions,
          library: libraryStatuses(state.localMods),
          inFlight: new Set(),
        },
        suggestion.remoteId,
      ) === null
        ? { streamSuggestions: [...state.streamSuggestions, suggestion] }
        : {},
    ),

  setStreamSuggestionStatus: (remoteId, status) =>
    set((state) => ({
      streamSuggestions: state.streamSuggestions.map((item) =>
        item.remoteId === remoteId ? { ...item, status } : item,
      ),
    })),

  dropStreamSuggestions: (remoteIds) =>
    set((state) => ({
      streamSuggestions: state.streamSuggestions.filter(
        (item) => !remoteIds.includes(item.remoteId),
      ),
    })),

  recordStreamSuggestionAsk: (remoteId, at) =>
    set((state) => ({
      streamSuggestionAsks: recordSuggestionAsk(
        state.streamSuggestionAsks,
        remoteId,
        at,
      ),
    })),

  setStreamSkinFileChoice: (remoteId, tree) =>
    set((state) => ({
      streamSkinFileChoices: {
        ...state.streamSkinFileChoices,
        [remoteId]: tree,
      },
    })),

  setStreamSuggestionsAutoApprove: (enabled) =>
    set({ streamSuggestionsAutoApprove: enabled }),
});
