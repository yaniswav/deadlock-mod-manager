import { create } from "zustand";
import {
  advanceVoteQueue,
  type VoteQueue,
  type VoteQueueEvent,
} from "./vote-queue";

/** Not persisted, see `VoteQueue`. */
export const useStreamVoteQueue = create<{ queue: VoteQueue | null }>()(() => ({
  queue: null,
}));

export const advanceStreamVoteQueue = (event: VoteQueueEvent) =>
  useStreamVoteQueue.setState(({ queue }) => ({
    queue: advanceVoteQueue(queue, event),
  }));
