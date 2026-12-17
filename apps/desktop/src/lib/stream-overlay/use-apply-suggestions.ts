import { toast } from "@deadlock-mods/ui/components/sonner";
import { useQuery } from "@tanstack/react-query";
import { useEffect } from "react";
import { useTranslation } from "react-i18next";
import { useWardrobePick } from "@/components/wardrobe/use-wardrobe-pick";
import { createLogger } from "@/lib/logger";
import { groupModsByHero } from "@/lib/mods/hero-mods";
import { nextMatchSkinsOn } from "@/lib/next-match-skins";
import { STALE_TIME_POLL } from "@/lib/query-constants";
import { swappableOwnSkins } from "@/lib/squads/hot-swap";
import { setStoredTreeChoice } from "@/lib/squads/squad-skin-tree";
import { usePersistedStore } from "@/lib/store";
import { findLocalMod } from "@/lib/store/selectors";
import { isGameRunning } from "@/lib/tauri-commands";
import type { LocalMod } from "@/types/mods";
import {
  libraryStatuses,
  suggestionApplyStep,
  suggestionStatus,
} from "./suggestion-rules";
import { needsFileChoice } from "./vote-candidates";

const logger = createLogger("stream-overlay");

// Told once per mod and app run; the row keeps offering the choice.
const toldToChoose = new Set<string>();
const toldToWait = new Set<string>();
// Still "toApply" while checked, so a render meanwhile must not start it again.
const checking = new Set<string>();

/** The hero the library puts the skin on; it can differ from the catalog's. */
const libraryHero = (mod: LocalMod) => {
  const groups = groupModsByHero([mod], {
    includeExtras: false,
    hidden: new Set(),
  });
  return [...groups].find(([, group]) => group.skins.length > 0)?.[0] ?? null;
};

/**
 * Puts on each chat suggestion the streamer chose "Download and apply" for,
 * once its download lands, the way the wardrobe does.
 */
export const useApplySuggestions = () => {
  const { t } = useTranslation();
  const profileId = usePersistedStore((state) => state.activeProfileId);
  const queue = usePersistedStore((state) => state.streamSuggestions);
  const localMods = usePersistedStore((state) => state.localMods);
  // A profile switch rewrites the hero's files; the pick waits for it.
  const isSwitching = usePersistedStore((state) => state.isSwitching);
  const fileChoices = usePersistedStore((state) => state.streamSkinFileChoices);
  const { mutateAsync: pick } = useWardrobePick(profileId).pick;
  const gamePath = usePersistedStore((state) => state.gamePath);
  // Only a retry trigger: a suggestion waiting for the game to close goes on once it does.
  const { data: gameRunning } = useQuery({
    queryKey: ["is-game-running"],
    queryFn: isGameRunning,
    staleTime: STALE_TIME_POLL,
    enabled: !!gamePath,
  });

  // The next-match apply and the install at game close read the streamer's file picks.
  useEffect(() => {
    setStoredTreeChoice(
      (remoteId) =>
        usePersistedStore.getState().streamSkinFileChoices[remoteId],
    );
    return () => setStoredTreeChoice(() => undefined);
  }, []);

  useEffect(() => {
    if (isSwitching || !queue.some((item) => item.status === "toApply")) return;
    const library = libraryStatuses(localMods);
    const ready = queue.filter(
      (item) =>
        !checking.has(item.remoteId) &&
        suggestionStatus(item, library.get(item.remoteId)) === "waitingToApply",
    );
    for (const { remoteId, name } of ready) {
      const mod = findLocalMod(localMods, remoteId);
      if (!mod) continue;
      const giveUp = () =>
        usePersistedStore
          .getState()
          .setStreamSuggestionStatus(remoteId, "approved");
      // Stays "toApply": choosing the files in the row puts it on.
      if (needsFileChoice(mod, fileChoices)) {
        if (!toldToChoose.has(remoteId)) {
          toldToChoose.add(remoteId);
          toast.info(t("streamOverlay.suggestions.chooseFilesFirst", { name }));
        }
        continue;
      }
      // Like the wardrobe: a mod touching critical game files never swaps.
      if (mod.usesCriticalPaths) {
        giveUp();
        toast.warning(
          t("streamOverlay.suggestions.applyUnavailable", { name }),
        );
        continue;
      }
      const hero = libraryHero(mod);
      if (!hero) {
        giveUp();
        toast.warning(t("streamOverlay.suggestions.applyNoHero", { name }));
        continue;
      }
      checking.add(remoteId);
      void (async () => {
        const step = await suggestionApplyStep(remoteId, {
          gameRunning: () =>
            isGameRunning().catch((error) => {
              logger
                .withError(error)
                .warn("Could not tell whether the game runs");
              return null;
            }),
          nextMatchOn: () => nextMatchSkinsOn(usePersistedStore.getState()),
          swappable: (remoteIds) =>
            swappableOwnSkins(remoteIds).catch((error) => {
              logger
                .withMetadata({ remoteId })
                .withError(error)
                .warn("Could not check a chat suggestion's files");
              return null;
            }),
        });
        if (step.kind === "wait") {
          if (step.reason === "gameRunning" && !toldToWait.has(remoteId)) {
            toldToWait.add(remoteId);
            toast.warning(t("streamOverlay.suggestions.applyLater", { hero }));
          }
          return;
        }
        giveUp();
        if (step.kind === "unavailable") {
          logger
            .withMetadata({ remoteId })
            .warn("Chat suggestion cannot go on from the next match");
          toast.warning(
            t("streamOverlay.suggestions.applyUnavailable", { name }),
          );
          return;
        }
        const { mode } = step;
        // The wardrobe pick toasts its own problems.
        const status = await pick({ hero, remoteId, mode }).catch((error) => {
          logger
            .withMetadata({ remoteId })
            .withError(error)
            .warn("Could not put on a chat suggestion");
          return undefined;
        });
        if (status === null || status?.kind === "applied") {
          toast.success(
            t(
              mode === "nextMatch"
                ? "streamOverlay.suggestions.appliedNextMatch"
                : "streamOverlay.suggestions.applied",
              { name, hero },
            ),
          );
        }
      })().finally(() => checking.delete(remoteId));
    }
  }, [queue, localMods, isSwitching, fileChoices, gameRunning, pick, t]);
};
