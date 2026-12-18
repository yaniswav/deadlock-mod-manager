import { toast } from "@deadlock-mods/ui/components/sonner";
import type { TFunction } from "i18next";
import { pickStatusText } from "@/components/wardrobe/wardrobe-pick-status";
import { createLogger } from "@/lib/logger";
import { nextMatchSkinsOn } from "@/lib/next-match-skins";
import { swappableOwnSkins, useHotSwapStatus } from "@/lib/squads/hot-swap";
import { requestReception } from "@/lib/squads/reception";
import { isSkinForHero } from "@/lib/squads/skin-for-hero";
import { pickApplyProblem } from "@/lib/squads/wardrobe";
import { usePersistedStore } from "@/lib/store";
import { findLocalMod } from "@/lib/store/selectors";
import { isGameRunning } from "@/lib/tauri-commands";
import { acceptVoteResult } from "./vote";
import { heroVoteOf, withHeroResult } from "./vote-group";
import { useStreamVote } from "./vote-store";
import { logStreamActivity } from "./stream-activity";
import {
  leadingOption,
  mergeTallies,
  talliesOf,
  totalVotes,
  useStreamVoteTallies,
  type VoteTallies,
} from "./vote-tallies";

const logger = createLogger("stream-overlay");

/**
 * Puts chat's winner on for the next match, the way the wardrobe does. Any
 * result for the open vote closes it at once (one hero's part of an "all at
 * once" vote), so a second overlay page posting the same result finds nothing
 * to apply. The fullest count seen decides, so a page that reloaded mid-vote
 * cannot win with the few votes it counted since.
 */
export const applyVoteResult = async (
  result: VoteTallies,
  t: TFunction,
  now = Date.now(),
) => {
  const open = useStreamVote.getState().vote;
  const vote = open ? heroVoteOf(open, result.voteId) : null;
  if (!open || !vote) {
    logger.debug("Ignored a vote result for no open vote");
    return;
  }
  useStreamVote.setState({ vote: withHeroResult(open, result.voteId) });
  const counted = mergeTallies(useStreamVoteTallies.getState().counted, result);
  useStreamVoteTallies.setState({ counted });
  const tallies = talliesOf(counted, result.voteId);
  const option = leadingOption(tallies, vote.champion);

  // Outside next-match mode the same pick would change installed files.
  const gameRunning = await isGameRunning().catch(() => false);
  const store = usePersistedStore.getState();
  const answer = { voteId: result.voteId, option };
  const decision = acceptVoteResult(vote, answer, {
    now,
    nextMatchOn: gameRunning && nextMatchSkinsOn(store) && !store.isSwitching,
    isSkin: (remoteId) => {
      const mod = store.localMods.find((entry) => entry.remoteId === remoteId);
      return (
        mod !== undefined &&
        !mod.usesCriticalPaths &&
        !mod.isNSFW &&
        isSkinForHero(mod, vote.heroKey)
      );
    },
  });
  if (decision.kind === "ignore") return;
  if (decision.kind === "keep") {
    logStreamActivity({
      at: Date.now(),
      kind: "voteKept",
      hero: vote.heroKey,
      votes: tallies[0] ?? 0,
      total: totalVotes(tallies),
    });
    toast.info(t("streamOverlay.vote.kept", { hero: vote.heroKey }));
    return;
  }
  const rejected = () =>
    logStreamActivity({
      at: Date.now(),
      kind: "voteRejected",
      hero: vote.heroKey,
    });
  if (decision.kind === "reject") {
    logger
      .withMetadata({ reason: decision.reason, gameRunning })
      .warn("Chat vote winner not applied");
    toast.warning(t(`streamOverlay.vote.rejected.${decision.reason}`));
    rejected();
    return;
  }

  // The wardrobe only offers skins a next-match apply can read; nor may chat.
  const sources = await swappableOwnSkins([decision.remoteId]).catch(
    () => null,
  );
  const source = sources?.get(decision.remoteId);
  if (!source || source.source === "unavailable") {
    logger
      .withMetadata({ remoteId: decision.remoteId, source: source?.source })
      .warn("Chat vote winner cannot go on from the next match");
    toast.warning(t("streamOverlay.vote.rejected.unavailable"));
    rejected();
    return;
  }

  const latest = usePersistedStore.getState();
  if (latest.isSwitching || latest.activeProfileId !== store.activeProfileId) {
    toast.warning(t("streamOverlay.vote.rejected.profileSwitched"));
    rejected();
    return;
  }
  const before = useHotSwapStatus.getState().status;
  latest.setOwnSkinPick({
    profileId: latest.activeProfileId,
    heroKey: vote.heroKey,
    remoteId: decision.remoteId,
  });
  latest.setStreamChatPick(vote.heroKey, {
    id: vote.id,
    remoteId: decision.remoteId,
    at: Date.now(),
  });
  await requestReception("change");
  const mod = findLocalMod(latest.localMods, decision.remoteId);
  const won = {
    hero: vote.heroKey,
    name: mod && !mod.isNSFW ? mod.name : t("streamOverlay.hiddenSkin"),
  };
  logStreamActivity({
    at: Date.now(),
    kind: "voteWon",
    hero: won.hero,
    skin: won.name,
    votes: tallies[option] ?? 0,
    total: totalVotes(tallies),
  });
  const problem = pickApplyProblem(before, useHotSwapStatus.getState().status);
  if (problem) {
    toast.warning(
      t("streamOverlay.vote.wonWithProblem", {
        ...won,
        problem: pickStatusText(t, problem),
      }),
    );
    return;
  }
  toast.success(t("streamOverlay.vote.won", won));
};
