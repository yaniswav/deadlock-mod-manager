import type { StateCreator } from "zustand";
import { GAME_VOTE_SIZE } from "@/lib/obs/game-vote";

type SavedObsConnection = { port: number; password: string };

export type StreamObsState = {
  /** Set only when the streamer ticks Remember; null keeps the password in memory alone. */
  streamObsSaved: SavedObsConnection | null;
  setStreamObsSaved: (saved: SavedObsConnection | null) => void;
  /** The in-game vote's size in OBS; drawn smaller when larger text leaves less room. */
  streamObsVoteSize: number;
  setStreamObsVoteSize: (size: number) => void;
};

export const createStreamObsSlice: StateCreator<
  StreamObsState,
  [],
  [],
  StreamObsState
> = (set) => ({
  streamObsSaved: null,
  setStreamObsSaved: (saved) => set({ streamObsSaved: saved }),
  streamObsVoteSize: GAME_VOTE_SIZE.max,
  setStreamObsVoteSize: (size) => set({ streamObsVoteSize: size }),
});
