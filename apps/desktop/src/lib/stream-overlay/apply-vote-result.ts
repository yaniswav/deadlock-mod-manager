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
import { isGameRunning } from "@/lib/tauri-commands";
import type { StreamOverlayVote } from "@/types/generated/StreamOverlayVote";
import { acceptVoteResult } from "./vote";
import { useStreamVote } from "./vote-store";
import {
  logStreamActivity,
  type StreamActivityRejection,
} from "./stream-activity";

const logger = createLogger("stream-overlay");

/**
 * Puts chat's winner on for the next match, the way the wardrobe does. Any
 * result for the open vote closes it at once, so a second overlay page posting
 * the same result finds nothing to apply.
 */
export const applyVoteResult = async (
  result: StreamOverlayVote,
  t: TFunction,
) => {
  const vote = useStreamVote.getState().vote;
  if (!vote || vote.id !== result.voteId) {
    logger.debug("Ignored a vote result for no open vote");
    return;
  }
  useStreamVote.setState({ vote: null });

  // Outside next-match mode the same pick would change installed files.
  const gameRunning = await isGameRunning().catch(() => false);
  const store = usePersistedStore.getState();
  const decision = acceptVoteResult(vote, result, {
    now: Date.now(),
    nextMatchOn: gameRunning && nextMatchSkinsOn(store) && !store.isSwitching,
    isSkin: (remoteId) => {
      const mod = store.localMods.find((entry) => entry.remoteId === remoteId);
      return (
        mod !== undefined &&
        !mod.usesCriticalPaths &&
        isSkinForHero(mod, vote.heroKey)
      );
    },
  });
  if (decision.kind === "ignore") return;
  const rejected = (reason: StreamActivityRejection) =>
    logStreamActivity({
      at: Date.now(),
      kind: "voteRejected",
      hero: vote.heroKey,
      reason,
    });
  if (decision.kind === "reject") {
    toast.warning(t(`streamOverlay.vote.rejected.${decision.reason}`));
    rejected(decision.reason);
    return;
  }

  // The wardrobe only offers skins a next-match apply can read; nor may chat.
  const sources = await swappableOwnSkins([decision.remoteId]).catch(
    () => null,
  );
  const source = sources?.get(decision.remoteId);
  if (!source || source.source === "unavailable") {
    toast.warning(t("streamOverlay.vote.rejected.unavailable"));
    rejected("unavailable");
    return;
  }

  const latest = usePersistedStore.getState();
  const before = useHotSwapStatus.getState().status;
  latest.setOwnSkinPick({
    profileId: latest.activeProfileId,
    heroKey: vote.heroKey,
    remoteId: decision.remoteId,
  });
  await requestReception("change");
  const mod = latest.localMods.find(
    (entry) => entry.remoteId === decision.remoteId,
  );
  const won = {
    hero: vote.heroKey,
    name: mod && !mod.isNSFW ? mod.name : t("streamOverlay.hiddenSkin"),
  };
  logStreamActivity({
    at: Date.now(),
    kind: "voteWon",
    hero: won.hero,
    skin: won.name,
    votes: result.tallies[result.option] ?? 0,
    total: result.tallies.reduce((sum, count) => sum + count, 0),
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
