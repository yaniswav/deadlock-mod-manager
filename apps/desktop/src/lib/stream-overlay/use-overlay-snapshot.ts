import type { TFunction } from "i18next";
import { useEffect, useMemo, useRef } from "react";
import { useTranslation } from "react-i18next";
import { useWardrobeCatalog } from "@/components/wardrobe/use-wardrobe-catalog";
import { usePlayerStats, useRankAssets } from "@/hooks/use-player-stats";
import { useSelectedSteamAccount } from "@/hooks/use-steam-accounts";
import { nextMatchSkinsOn } from "@/lib/next-match-skins";
import { useHotSwapStatus } from "@/lib/squads/hot-swap";
import { wardrobeMode } from "@/lib/squads/wardrobe";
import { rankLabel, resolveRank } from "@/lib/stats/api";
import { usePersistedStore } from "@/lib/store";
import type { LiveScoreboardPlayer } from "@/types/generated/LiveScoreboardPlayer";
import type { LocalMod } from "@/types/mods";
import { buildOverlayState } from "./build-state";
import { overlayPhase } from "./phase";
import { sessionSummary } from "./session";
import { heroSkinLooks } from "./skin-looks";
import type {
  OverlayLabels,
  OverlayPhase,
  OverlayRank,
  StreamOverlayState,
} from "./types";
import { useLiveHero } from "./use-live-hero";
import { useSettledPhase } from "./use-settled-phase";
import { useRefreshSessionStats } from "./use-refresh-session-stats";
import { useStreamVote } from "./vote-store";
import { useStreamVoteTallies } from "./vote-tallies";
import { queueStep } from "./vote-queue";
import { useStreamVoteQueue } from "./vote-queue-store";
import { useStreamTest } from "./use-stream-test";
import { type MomentTrack, nextMoments } from "./moments";
import { showStreamMoment, useStreamMoment } from "./use-stream-moment";

/** Shows a banner when the local player's own numbers or the phase change. */
const useLiveMoments = (
  phase: OverlayPhase,
  me: LiveScoreboardPlayer | undefined,
) => {
  const track = useRef<MomentTrack | null>(null);
  const kills = me?.kills ?? null;
  const streak = me?.killStreak ?? null;
  const deaths = me?.deaths ?? null;
  useEffect(() => {
    const next = nextMoments(track.current, {
      phase,
      kills,
      streak,
      deaths,
      at: Date.now(),
    });
    track.current = next.track;
    const [first] = next.moments;
    if (first) showStreamMoment(first);
  }, [phase, kills, streak, deaths]);
};

const overlayLabels = (t: TFunction): OverlayLabels => ({
  rank: t("streamOverlay.page.rank"),
  session: t("streamOverlay.page.session"),
  wins: t("streamOverlay.page.wins"),
  losses: t("streamOverlay.page.losses"),
  kills: t("streamOverlay.page.kills"),
  deaths: t("streamOverlay.page.deaths"),
  assists: t("streamOverlay.page.assists"),
  souls: t("streamOverlay.page.souls"),
  teamLead: t("streamOverlay.page.teamLead"),
  chatVote: t("streamOverlay.page.chatVote"),
  momentDeath: t("streamOverlay.page.momentDeath"),
  momentKill: t("streamOverlay.page.momentKill"),
  momentAssist: t("streamOverlay.page.momentAssist"),
  momentMultiKill: t("streamOverlay.page.momentMultiKill"),
  momentMatchStart: t("streamOverlay.page.momentMatchStart"),
  momentMatchEnd: t("streamOverlay.page.momentMatchEnd"),
  doubleKill: t("streamOverlay.page.doubleKill"),
  tripleKill: t("streamOverlay.page.tripleKill"),
  quadKill: t("streamOverlay.page.quadKill"),
  wearing: t("streamOverlay.page.wearing"),
  currentSkin: t("streamOverlay.page.currentSkin"),
  chatsPick: t("streamOverlay.page.chatsPick"),
  nextMatch: t("streamOverlay.page.nextMatch"),
  nextInHideout: t("streamOverlay.page.nextInHideout"),
  rankDelta: t("streamOverlay.page.rankDelta"),
  inMatch: t("streamOverlay.page.inMatch"),
  level: t("streamOverlay.page.level"),
  even: t("streamOverlay.page.even"),
  hiddenSkin: t("streamOverlay.hiddenSkin"),
  defaultLook: t("streamOverlay.page.defaultLook"),
  byAuthor: t("streamOverlay.page.byAuthor"),
  keepOrSwap: t("streamOverlay.page.keepOrSwap"),
  chatPicked: t("streamOverlay.page.chatPicked"),
  chatKept: t("streamOverlay.page.chatKept"),
  nextHeroSkin: t("streamOverlay.page.nextHeroSkin"),
  thisHero: t("streamOverlay.page.thisHero"),
  closed: t("streamOverlay.page.closed"),
  voteHint: t("streamOverlay.page.voteHint"),
  voteTie: t("streamOverlay.page.voteTie"),
  oneVote: t("streamOverlay.page.oneVote"),
  votes: t("streamOverlay.page.votes"),
  noVotes: t("streamOverlay.page.noVotes"),
  voteStep: t("streamOverlay.page.voteStep"),
  voteNext: t("streamOverlay.page.voteNext"),
  voteAllTitle: t("streamOverlay.page.voteAllTitle"),
  voteAllHint: t("streamOverlay.page.voteAllHint"),
});

/** A shorter gap in the live status mid-match never cuts OBS to the lobby scene. */
const SCENE_GRACE_MS = 10_000;

let sessionSince: number | null = null;
/** Session W/L counts from the first time the overlay ran this app session. */
const sessionStart = () => {
  sessionSince ??= Date.now();
  return sessionSince;
};

/** Everything the overlay page shows, gathered from the stores and queries that already hold it. */
export const useOverlaySnapshot = (): StreamOverlayState => {
  const { t } = useTranslation();
  const widgets = usePersistedStore((state) => state.streamOverlayWidgets);
  const scenes = usePersistedStore((state) => state.streamOverlayScenes);
  const layouts = usePersistedStore((state) => state.streamOverlayLayouts);
  const theme = usePersistedStore((state) => state.streamOverlayTheme);
  const backdrop = usePersistedStore((state) => state.streamOverlayBackdrop);
  const test = useStreamTest((state) => state.test);
  const moment = useStreamMoment((state) => state.moment);
  const show = usePersistedStore((state) => state.streamOverlayShowWhen);
  const twitchChannel = usePersistedStore((state) => state.twitchChannel);
  const tiktok = usePersistedStore((state) => state.streamTikTok);
  const socialStream = usePersistedStore((state) => state.streamSocialStream);
  const localMods = usePersistedStore((state) => state.localMods);
  const hotSwapOn = usePersistedStore(nextMatchSkinsOn);
  const hotSwapStatus = useHotSwapStatus((state) => state.status);
  const vote = useStreamVote((state) => state.vote);
  const queue = useStreamVoteQueue((state) => state.queue);
  const voteCounts = useStreamVoteTallies((state) => state.counted);
  const chatPicks = usePersistedStore((state) => state.streamChatPicks);
  const { gameRunning, status, board, heroKey } = useLiveHero();
  const mode = wardrobeMode(gameRunning, hotSwapOn);
  const { groups, picks, loaded, overlayPicks, benchHero } =
    useWardrobeCatalog(mode);
  const { accountId } = useSelectedSteamAccount();
  const wantsStats = widgets.rank || widgets.session;
  const statsAccount = wantsStats ? accountId : null;
  const stats = usePlayerStats(statsAccount);
  useRefreshSessionStats(statsAccount);
  const rankAssets = useRankAssets().data?.data;
  const since = sessionStart();

  const mods = useMemo(
    () =>
      new Map<string, LocalMod>(localMods.map((mod) => [mod.remoteId, mod])),
    [localMods],
  );

  const group = heroKey ? groups?.get(heroKey) : undefined;
  const looks = heroKey
    ? heroSkinLooks({
        hero: heroKey,
        mode,
        skinIds: group?.skins.map((mod) => mod.remoteId) ?? [],
        installedIds: group?.activeSkins.map((mod) => mod.remoteId) ?? [],
        pick: picks.get(heroKey),
        benchRuns: heroKey === benchHero,
        loaded,
        shown: overlayPicks,
        hotSwapStatus,
      })
    : null;
  const worn = looks?.wornId ? mods.get(looks.wornId) : undefined;
  const nextSkin = looks?.next ? mods.get(looks.next.remoteId) : undefined;
  // Only once the hero wears it, so a pick banked mid-match waits for the next.
  const chatPick = heroKey ? chatPicks[heroKey] : undefined;
  const chatPickSkin =
    chatPick && looks?.wornId === chatPick.remoteId
      ? mods.get(chatPick.remoteId)
      : undefined;

  const phase = useSettledPhase(
    overlayPhase(status, gameRunning),
    SCENE_GRACE_MS,
  );
  useLiveMoments(
    phase,
    board?.friendly.find((player) => player.isLocal),
  );

  const badge = stats.rank?.badge;
  const label = badge === undefined ? null : rankLabel(badge, rankAssets ?? []);
  const rank: OverlayRank | null = label
    ? { label, image: resolveRank(badge, rankAssets ?? []).image ?? null }
    : null;

  return buildOverlayState({
    phase,
    board,
    heroKey,
    worn: worn ?? null,
    next:
      looks?.next && nextSkin
        ? { skin: nextSkin, timing: looks.next.timing }
        : null,
    rank,
    session:
      statsAccount === null ? null : sessionSummary(stats.allMatches, since),
    vote: vote
      ? { open: vote, skins: mods, step: queueStep(queue, vote.id) }
      : null,
    voteCounts,
    widgets,
    scenes,
    layouts,
    theme,
    backdrop,
    test,
    moment,
    show,
    twitchChannel,
    tiktok,
    socialStream,
    hiddenSkinLabel: t("streamOverlay.hiddenSkin"),
    chatPick:
      chatPick && chatPickSkin ? { id: chatPick.id, skin: chatPickSkin } : null,
    labels: overlayLabels(t),
  });
};
