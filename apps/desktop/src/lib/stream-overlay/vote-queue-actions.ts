import { toast } from "@deadlock-mods/ui/components/sonner";
import type { TFunction } from "i18next";
import { flushSync } from "react-dom";
import i18n from "@/lib/i18n";
import { createLogger } from "@/lib/logger";
import { groupModsByHero } from "@/lib/mods/hero-mods";
import { type State, usePersistedStore } from "@/lib/store";
import {
  currentSkinId,
  leastShown,
  type VoteSkinContext,
  wornBesideCurrent,
} from "./auto-vote";
import { logStreamActivity } from "./stream-activity";
import {
  libraryStatuses,
  preferSuggestion,
  readySuggestionIds,
  unreviewedSuggestionIds,
} from "./suggestion-rules";
import { challengers, openVote } from "./vote";
import { voteCandidates } from "./vote-candidates";
import type { HeroVote, OpenVote, QueuedVote } from "./types";
import { groupHeroVotes, listHeroes, openGroupVote } from "./vote-group";
import {
  advanceVoteQueue,
  QUEUE_PAUSE_MS,
  startVoteQueue,
  type VoteQueue,
} from "./vote-queue";
import { advanceStreamVoteQueue, useStreamVoteQueue } from "./vote-queue-store";
import { useStreamVote } from "./vote-store";
import { canRestoreVote } from "./vote-undo";

const logger = createLogger("stream-overlay");

const CANCELLED_TOAST_ID = "stream-vote-cancelled";
const UNDO_MS = 8000;

const NO_HIDDEN: ReadonlySet<string> = new Set();

/** How automatic and queued votes pick each hero's skins from the library. */
export const storeVoteSkinContext = (store: State): VoteSkinContext => {
  const groups = groupModsByHero(store.localMods, {
    includeExtras: false,
    hidden: NO_HIDDEN,
  });
  return {
    candidates: voteCandidates(store.localMods, store.streamSkinFileChoices),
    unticked: store.streamUntickedSkins,
    unreviewed: unreviewedSuggestionIds(store.streamSuggestions),
    current: (key) =>
      currentSkinId(
        store.ownSkinPicks,
        store.activeProfileId,
        key,
        groups.get(key)?.activeSkins[0]?.remoteId,
      ),
    alsoWorn: (key) =>
      wornBesideCurrent(
        store.ownSkinPicks,
        store.activeProfileId,
        key,
        (groups.get(key)?.activeSkins ?? []).map((mod) => mod.remoteId),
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

/** Opens the queue's current vote, the way an automatic vote opens. */
export const openQueuedVote = (t: TFunction) => {
  const queue = useStreamVoteQueue.getState().queue;
  const entry = queue?.votes[queue.index];
  if (!queue || !entry) return;
  const at = Date.now();
  const store = usePersistedStore.getState();
  const heroes = entry.group ?? [entry];
  const timing = {
    id: crypto.randomUUID(),
    durationS: store.streamAutoVote.durationS,
    now: at,
  };
  const vote = entry.group
    ? openGroupVote({ ...timing, lead: entry, heroes: entry.group })
    : openVote({
        ...timing,
        heroKey: entry.heroKey,
        remoteIds: entry.remoteIds,
        champion: entry.champion,
      });
  // Before the vote, so its first snapshot already carries the step.
  advanceStreamVoteQueue({ kind: "opened", voteId: vote.id });
  useStreamVote.setState({ vote });
  store.setStreamLastVotedHero(entry.heroKey);
  store.recordStreamSkinOffers(
    heroes.flatMap((hero) => challengers(hero)),
    at,
  );
  const names = listHeroes(
    heroes.map((hero) => hero.heroKey),
    i18n.language,
  );
  logger
    .withMetadata({
      hero: names,
      auto: queue.auto,
      step: queue.index + 1,
      total: queue.votes.length,
    })
    .info("Queued vote started");
  if (queue.index > 0) {
    toast.info(
      t("streamOverlay.vote.queueNext", {
        hero: names,
        index: queue.index + 1,
        total: queue.votes.length,
      }),
    );
  } else if (queue.auto) {
    toast.info(t("streamOverlay.autoVote.started", { hero: names }));
  }
  for (const hero of heroes) {
    logStreamActivity({
      at,
      kind: "voteStarted",
      hero: hero.heroKey,
      auto: queue.auto,
    });
  }
};

export const startStreamVoteQueue = (
  votes: QueuedVote[],
  auto: boolean,
  t: TFunction,
) => {
  useStreamVoteQueue.setState({ queue: startVoteQueue(votes, auto) });
  openQueuedVote(t);
};

/** "All at once"; a single hero gets a plain vote. False when no hero can be voted on. */
export const startStreamGroupVote = (
  votes: readonly HeroVote[],
  auto: boolean,
  t: TFunction,
): boolean => {
  const queued = groupHeroVotes(votes);
  if (queued.length === 0) return false;
  startStreamVoteQueue(queued, auto, t);
  return true;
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

/** Cancels the vote with an Undo; `turnOff` turns the overlay off with it, and Undo back on. */
export const cancelVoteWithUndo = (
  vote: OpenVote,
  t: TFunction,
  { turnOff = false }: { turnOff?: boolean } = {},
) => {
  // Without the overlay the whole queue stops, even one paused behind this vote.
  const runningQueue = useStreamVoteQueue.getState().queue;
  const ownQueue = cancelStreamVote(vote.id);
  const queue = turnOff ? runningQueue : ownQueue;
  const setOverlay = usePersistedStore.getState().setStreamOverlayEnabled;
  if (turnOff) setOverlay(false);

  const cancelledAt = Date.now();
  let latestStartedId = vote.id;
  const stopWatching = useStreamVote.subscribe(({ vote: next }) => {
    if (next) latestStartedId = next.id;
  });
  // A hovered toast outlives UNDO_MS, and the overlay keeps chat's ballots only about that long.
  const restorable = () =>
    Date.now() - cancelledAt < UNDO_MS &&
    canRestoreVote(vote, {
      current: useStreamVote.getState().vote,
      latestStartedId,
      overlayOn: turnOff || usePersistedStore.getState().streamOverlayEnabled,
      now: Date.now(),
    });
  const undo = () => {
    stopWatching();
    if (!restorable()) {
      toast.error(t("streamOverlay.vote.undoTooLate"));
      return;
    }
    // Mounted first: StrictMode's extra unmount of the runtime empties the vote slot.
    if (turnOff) flushSync(() => setOverlay(true));
    if (queue) useStreamVoteQueue.setState({ queue });
    useStreamVote.setState({ vote });
  };
  const heroes = listHeroes(
    (vote.group?.heroes ?? [vote]).map((hero) => hero.heroKey),
    i18n.language,
  );
  toast(
    turnOff
      ? t("streamOverlay.vote.cancelledByOff", { heroes })
      : vote.group
        ? t("streamOverlay.vote.cancelledAll", { heroes })
        : t("streamOverlay.vote.cancelled", { hero: vote.heroKey }),
    {
      id: CANCELLED_TOAST_ID,
      duration: UNDO_MS,
      onDismiss: stopWatching,
      onAutoClose: stopWatching,
      action: restorable()
        ? { label: t("streamOverlay.vote.undo"), onClick: undo }
        : undefined,
    },
  );
};

/** Turns the overlay off; a vote or a queue it stops can come back with Undo. */
export const turnOverlayOff = (t: TFunction) => {
  const { vote } = useStreamVote.getState();
  const now = Date.now();
  // A vote past its end cannot come back, but the heroes after it can.
  const running = useStreamVoteQueue.getState().queue;
  const queue = vote
    ? advanceVoteQueue(running, {
        kind: "voteClosed",
        voteId: vote.id,
        at: now,
      })
    : running;
  if (vote && (now < vote.endsAt || !queue)) {
    cancelVoteWithUndo(vote, t, { turnOff: true });
    return;
  }
  const setOverlay = usePersistedStore.getState().setStreamOverlayEnabled;
  advanceStreamVoteQueue({ kind: "cancel" });
  useStreamVote.setState({ vote: null });
  setOverlay(false);
  if (!queue) return;
  const undo = () => {
    if (useStreamVote.getState().vote || useStreamVoteQueue.getState().queue) {
      toast.error(t("streamOverlay.vote.undoTooLate"));
      return;
    }
    // Mounted first, as for a vote.
    flushSync(() => setOverlay(true));
    useStreamVoteQueue.setState({
      queue: { ...queue, nextAt: Date.now() + QUEUE_PAUSE_MS },
    });
  };
  toast(t("streamOverlay.vote.queueStoppedByOff"), {
    id: CANCELLED_TOAST_ID,
    duration: UNDO_MS,
    action: { label: t("streamOverlay.vote.undo"), onClick: undo },
  });
};
