import { invoke } from "@tauri-apps/api/core";
import logger from "@/lib/logger";
import type { SquadsOverlayMap } from "@/types/generated/SquadsOverlayMap";
import type { SquadsOverlayOutcome } from "@/types/generated/SquadsOverlayOutcome";
import type { SquadsOverlaySkin } from "@/types/generated/SquadsOverlaySkin";

const NEXT_MATCH_MAP: SquadsOverlayMap = "start";

/** Friends' skins the running game shows from its next match; an empty list removes them. */
export const applySquadsOverlay = (skins: SquadsOverlaySkin[]) =>
  invoke<SquadsOverlayOutcome>("apply_squads_overlay", {
    map: NEXT_MATCH_MAP,
    skins,
  });

let removals = 0;

/** How many removals have started, so an apply can tell one ran while it worked. */
export const removalCount = (): number => removals;

/** Removes the next-match skins from every profile. Null when that failed, which is logged. */
export const removeSquadsOverlays =
  async (): Promise<SquadsOverlayOutcome | null> => {
    removals++;
    try {
      return await invoke<SquadsOverlayOutcome>("remove_squads_overlays");
    } catch (error) {
      logger.withError(error).warn("Could not remove the next-match skins");
      return null;
    }
  };
