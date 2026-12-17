import { toast } from "@deadlock-mods/ui/components/sonner";
import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { createLogger } from "@/lib/logger";
import { usePersistedStore } from "@/lib/store";
import {
  autoVoteHeroes,
  autoVoteMatchMode,
  backInHideout,
  matchEnded,
  NO_PLAYED_MATCH,
  type PlayedMatch,
  phaseSettleDelay,
  planAutoVote,
  predictedHero,
  trackPlayedMatch,
  walksHeroList,
} from "./auto-vote";
import { overlayPhase } from "./phase";
import type { OverlayPhase } from "./types";
import { useHeroTally } from "./use-hero-tally";
import { useLiveHero } from "./use-live-hero";
import { useVoteReady } from "./use-vote-ready";
import { challengers, openVote } from "./vote";
import { buildVoteQueue, voteQueueHeroes } from "./vote-queue";
import {
  startStreamVoteQueue,
  storeVoteSkinContext,
} from "./vote-queue-actions";
import { startStreamGroupVote } from "./vote-group-actions";
import { useStreamVote } from "./vote-store";
import { useVoteQueue } from "./use-vote-queue";
import { logStreamActivity } from "./stream-activity";

const logger = createLogger("stream-overlay");

/** The phase, holding "match" while the lobby is briefly gone mid-match. */
const useSettledPhase = (next: OverlayPhase) => {
  const [settled, setSettled] = useState(next);
  const latest = useRef(next);
  useEffect(() => {
    latest.current = next;
  }, [next]);
  const delay = phaseSettleDelay(settled, next);
  if (delay === 0 && settled !== next) setSettled(next);
  // Keyed on the delay alone, so menu <-> queue during the hold doesn't restart it.
  useEffect(() => {
    if (delay === 0) return;
    const timer = setTimeout(() => setSettled(latest.current), delay);
    return () => clearTimeout(timer);
  }, [delay]);
  return delay === 0 ? next : settled;
};

/**
 * Tallies the hero of each finished match and, with auto votes on, opens a
 * skin vote for it back in the hideout, the way the manual Start vote does.
 */
export const useAutoVote = () => {
  const { t } = useTranslation();
  const { status, gameRunning, heroKey, matchMode } = useLiveHero();
  const livePhase = overlayPhase(status, gameRunning);
  const phase = useSettledPhase(livePhase);
  const { ready } = useVoteReady();
  const tally = useHeroTally();
  const prevLivePhase = useRef<OverlayPhase>(livePhase);
  const prevPhase = useRef<OverlayPhase>(phase);
  const played = useRef<PlayedMatch>(NO_PLAYED_MATCH);
  const countedMatch = useRef<string | null>(null);
  const votedMatch = useRef<string | null>(null);
  useVoteQueue(phase, ready);

  useEffect(() => {
    played.current = trackPlayedMatch(played.current, {
      prev: prevLivePhase.current,
      phase: livePhase,
      lobbyId: status?.current?.lobbyId,
      heroKey,
      mode: matchMode,
      now: Date.now(),
    });
    prevLivePhase.current = livePhase;
  }, [livePhase, heroKey, matchMode, status]);

  useEffect(() => {
    const prev = prevPhase.current;
    prevPhase.current = phase;
    if (prev === phase) return;

    const at = Date.now();
    const { hero, matchId, startedAt, mode, endedAt } = played.current;
    // Without a lobby id, the start time tells this match from the next one.
    const matchKey = matchId ?? `started:${startedAt ?? at}`;
    const store = usePersistedStore.getState();
    if (matchEnded(prev, phase) && hero && countedMatch.current !== matchKey) {
      countedMatch.current = matchKey;
      store.recordStreamHeroPlayed(hero, at);
      // Its reveal had this match; a new vote banks the next one.
      store.clearStreamChatPick(hero, startedAt ?? at);
    }

    const settings = store.streamAutoVote;
    if (!settings.enabled || !backInHideout(prev, phase)) return;
    const heroArgs = {
      mode: settings.heroMode,
      list: settings.heroes,
      // The list is the fallback when the hero just played is unknown.
      predicted:
        settings.heroMode === "list" ? hero : predictedHero(hero, tally, at),
      lastVoted: store.streamLastVotedHero,
    };
    const heroes = walksHeroList(settings.format)
      ? voteQueueHeroes({ list: settings.heroes, predicted: hero })
      : autoVoteHeroes(heroArgs);
    const skinContext = storeVoteSkinContext(store);
    const plan = planAutoVote(prev, phase, {
      ...skinContext,
      matchKey,
      lastAutoVoteMatchKey: votedMatch.current,
      heroes,
      voteOpen: useStreamVote.getState().vote !== null,
      ready,
      mode: autoVoteMatchMode(mode),
      modes: settings.modes,
      playedMs: startedAt === null ? null : (endedAt ?? at) - startedAt,
    });
    if (!plan) return;
    if (plan.kind === "blocked") {
      logger
        .withMetadata({ reason: plan.reason, hero: plan.hero })
        .info("No automatic vote for this match");
      toast.warning(
        t(`streamOverlay.autoVote.blocked.${plan.reason}`, {
          hero: plan.hero,
        }),
      );
      return;
    }

    votedMatch.current = matchKey;
    // The plan's hero leads: the same rule picked it from the same heroes.
    if (settings.format === "queue") {
      startStreamVoteQueue(buildVoteQueue(heroes, skinContext), true, t);
      return;
    }
    if (settings.format === "all") {
      startStreamGroupVote(buildVoteQueue(heroes, skinContext), true, t);
      return;
    }
    store.setStreamLastVotedHero(plan.heroKey);
    const vote = openVote({
      id: crypto.randomUUID(),
      heroKey: plan.heroKey,
      remoteIds: plan.remoteIds,
      durationS: settings.durationS,
      now: at,
      champion: plan.champion,
    });
    useStreamVote.setState({ vote });
    store.recordStreamSkinOffers(challengers(vote), at);
    logger
      .withMetadata({ hero: plan.heroKey, options: plan.remoteIds.length })
      .info("Automatic vote started");
    toast.info(t("streamOverlay.autoVote.started", { hero: plan.heroKey }));
    logStreamActivity({
      at,
      kind: "voteStarted",
      hero: plan.heroKey,
      auto: true,
    });
  }, [phase, ready, tally, t]);
};
