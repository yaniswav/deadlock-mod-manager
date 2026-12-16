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
import type { OverlayPhase, OverlayRank, StreamOverlayState } from "./types";
import { useLiveHero } from "./use-live-hero";
import { useRefreshSessionStats } from "./use-refresh-session-stats";
import { useStreamVote } from "./vote-store";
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
  const assists = me?.assists ?? null;
  useEffect(() => {
    const next = nextMoments(track.current, {
      phase,
      kills,
      streak,
      deaths,
      assists,
      at: Date.now(),
    });
    track.current = next.track;
    const [first] = next.moments;
    if (first) showStreamMoment(first);
  }, [phase, kills, streak, deaths, assists]);
};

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

  const phase = overlayPhase(status, gameRunning);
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
    vote: vote ? { open: vote, skins: mods } : null,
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
  });
};
