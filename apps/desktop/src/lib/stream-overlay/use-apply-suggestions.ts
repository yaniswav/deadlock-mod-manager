import { toast } from "@deadlock-mods/ui/components/sonner";
import { useEffect } from "react";
import { useTranslation } from "react-i18next";
import { useWardrobePick } from "@/components/wardrobe/use-wardrobe-pick";
import { createLogger } from "@/lib/logger";
import { groupModsByHero } from "@/lib/mods/hero-mods";
import { nextMatchSkinsOn } from "@/lib/next-match-skins";
import { swappableOwnSkins } from "@/lib/squads/hot-swap";
import { setStoredTreeChoice } from "@/lib/squads/squad-skin-tree";
import { wardrobeMode } from "@/lib/squads/wardrobe";
import { usePersistedStore } from "@/lib/store";
import { findLocalMod } from "@/lib/store/selectors";
import { isGameRunning } from "@/lib/tauri-commands";
import type { LocalMod } from "@/types/mods";
import { libraryStatuses, suggestionStatus } from "./suggestion-rules";
import { needsFileChoice } from "./vote-candidates";

const logger = createLogger("stream-overlay");

// Told once per mod and app run; the row keeps offering the choice.
const toldToChoose = new Set<string>();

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
        item.status === "toApply" &&
        suggestionStatus(item, library.get(item.remoteId)) === "ready",
    );
    for (const { remoteId, name } of ready) {
      const mod = findLocalMod(localMods, remoteId);
      if (!mod) continue;
      // Stays "toApply": choosing the files in the row puts it on.
      if (needsFileChoice(mod, fileChoices)) {
        if (!toldToChoose.has(remoteId)) {
          toldToChoose.add(remoteId);
          toast.info(t("streamOverlay.suggestions.chooseFilesFirst", { name }));
        }
        continue;
      }
      // Marked first so the next render does not apply it twice.
      usePersistedStore
        .getState()
        .setStreamSuggestionStatus(remoteId, "approved");
      // Like the wardrobe: a mod touching critical game files never swaps.
      if (mod.usesCriticalPaths) {
        toast.warning(
          t("streamOverlay.suggestions.applyUnavailable", { name }),
        );
        continue;
      }
      const hero = libraryHero(mod);
      if (!hero) {
        toast.warning(t("streamOverlay.suggestions.applyNoHero", { name }));
        continue;
      }
      void (async () => {
        const running = await isGameRunning().catch((error) => {
          logger.withError(error).warn("Could not tell whether the game runs");
          return true;
        });
        const mode = wardrobeMode(
          running,
          nextMatchSkinsOn(usePersistedStore.getState()),
        );
        if (mode === "view") {
          toast.warning(t("streamOverlay.suggestions.applyLater", { hero }));
          return;
        }
        // The wardrobe only offers skins a next-match apply can read.
        if (mode === "nextMatch") {
          const sources = await swappableOwnSkins([remoteId]).catch((error) => {
            logger
              .withMetadata({ remoteId })
              .withError(error)
              .warn("Could not check a chat suggestion's files");
            return null;
          });
          const source = sources?.get(remoteId);
          if (!source || source.source === "unavailable") {
            logger
              .withMetadata({ remoteId, source: source?.source })
              .warn("Chat suggestion cannot go on from the next match");
            toast.warning(
              t("streamOverlay.suggestions.applyUnavailable", { name }),
            );
            return;
          }
        }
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
      })();
    }
  }, [queue, localMods, isSwitching, fileChoices, pick, t]);
};
