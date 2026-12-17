import { toast } from "@deadlock-mods/ui/components/sonner";
import type { TFunction } from "i18next";
import { createLogger } from "@/lib/logger";
import { groupModsByHero } from "@/lib/mods/hero-mods";
import { type State, usePersistedStore } from "@/lib/store";
import { currentSkinId, leastShown, type VoteSkinContext } from "./auto-vote";
import { logStreamActivity } from "./stream-activity";
import {
  libraryStatuses,
  preferSuggestion,
  readySuggestionIds,
  unreviewedSuggestionIds,
} from "./suggestion-rules";
import { challengers, openVote } from "./vote";
import { voteCandidates } from "./vote-candidates";
import type { HeroVote } from "./types";
import { startVoteQueue, type VoteQueue } from "./vote-queue";
import { advanceStreamVoteQueue, useStreamVoteQueue } from "./vote-queue-store";
import { useStreamVote } from "./vote-store";

const logger = createLogger("stream-overlay");

const NO_HIDDEN: ReadonlySet<string> = new Set();

/** How automatic and queued votes pick each hero's skins from the library. */
export const storeVoteSkinContext = (store: State): VoteSkinContext => {
  const groups = groupModsByHero(store.localMods, {
    includeExtras: false,
    hidden: NO_HIDDEN,
  });
  return {
    candidates: voteCandidates(store.localMods, store.streamSkinFileChoices),
    approved: store.streamVoteSkins,
    unreviewed: unreviewedSuggestionIds(store.streamSuggestions),
    current: (key) =>
      currentSkinId(
        store.ownSkinPicks,
        store.activeProfileId,
        key,
        groups.get(key)?.activeSkins[0]?.remoteId,
      ),
    options: store.streamAutoVote.options,
    pick: preferSuggestion(
      readySuggestionIds(
        store.streamSuggestions,
        libraryStatuses(store.localMods),
      ),
      leastShown(store.streamSkinOffers, Math.random),
    ),
  };
};

/** Opens the vote of the queue's current hero, the way an automatic vote opens. */
export const openQueuedVote = (t: TFunction) => {
  const queue = useStreamVoteQueue.getState().queue;
  const entry = queue?.votes[queue.index];
  if (!queue || !entry) return;
  const at = Date.now();
  const store = usePersistedStore.getState();
  const vote = openVote({
    id: crypto.randomUUID(),
    heroKey: entry.heroKey,
    remoteIds: entry.remoteIds,
    champion: entry.champion,
    durationS: store.streamAutoVote.durationS,
    now: at,
  });
  // Before the vote, so its first snapshot already carries the step.
  advanceStreamVoteQueue({ kind: "opened", voteId: vote.id });
  useStreamVote.setState({ vote });
  store.setStreamLastVotedHero(entry.heroKey);
  store.recordStreamSkinOffers(challengers(vote), at);
  logger
    .withMetadata({
      hero: entry.heroKey,
      step: queue.index + 1,
      total: queue.votes.length,
    })
    .info("Queued vote started");
  if (queue.index > 0) {
    toast.info(
      t("streamOverlay.vote.queueNext", {
        hero: entry.heroKey,
        index: queue.index + 1,
        total: queue.votes.length,
      }),
    );
  } else if (queue.auto) {
    toast.info(t("streamOverlay.autoVote.started", { hero: entry.heroKey }));
  }
  logStreamActivity({
    at,
    kind: "voteStarted",
    hero: entry.heroKey,
    auto: queue.auto,
  });
};

export const startStreamVoteQueue = (
  votes: HeroVote[],
  auto: boolean,
  t: TFunction,
) => {
  useStreamVoteQueue.setState({ queue: startVoteQueue(votes, auto) });
  openQueuedVote(t);
};

/** Empties the vote slot; a queue whose vote this was stops. Returns that queue, for an undo. */
export const cancelStreamVote = (voteId: string): VoteQueue | null => {
  const queue = useStreamVoteQueue.getState().queue;
  const ownQueue = queue?.voteId === voteId ? queue : null;
  // Before the vote: emptying its slot would otherwise read as a close and move the queue on.
  if (ownQueue) advanceStreamVoteQueue({ kind: "cancel" });
  useStreamVote.setState({ vote: null });
  return ownQueue;
};
