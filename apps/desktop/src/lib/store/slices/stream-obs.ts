import type { StateCreator } from "zustand";

type SavedObsConnection = { port: number; password: string };

export type StreamObsState = {
  /** Set only when the streamer ticks Remember; null keeps the password in memory alone. */
  streamObsSaved: SavedObsConnection | null;
  setStreamObsSaved: (saved: SavedObsConnection | null) => void;
};

export const createStreamObsSlice: StateCreator<
  StreamObsState,
  [],
  [],
  StreamObsState
> = (set) => ({
  streamObsSaved: null,
  setStreamObsSaved: (saved) => set({ streamObsSaved: saved }),
});
