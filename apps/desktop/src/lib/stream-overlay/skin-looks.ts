import type { HotSwapStatus, OverlayPicks } from "@/lib/squads/hot-swap";
import {
  pendingPickTiming,
  pickWaitsForClose,
  type WardrobeMode,
  wardrobeHeroLook,
} from "@/lib/squads/wardrobe";
import { wardrobePickStatus } from "@/lib/squads/wardrobe-pick-status";
import type { SquadsOverlayMap } from "@/types/generated/SquadsOverlayMap";
import type { HeroSkinLooks } from "./types";

type HeroSkinLooksInput = {
  hero: string;
  mode: WardrobeMode;
  skinIds: readonly string[];
  installedIds: readonly string[];
  pick: string | null | undefined;
  benchRuns: boolean;
  loaded: readonly SquadsOverlayMap[];
  shown: OverlayPicks;
  hotSwapStatus: HotSwapStatus | null;
};

/**
 * The skin a hero wears now and the pick it wears from the next match, read
 * the way the wardrobe reads them. A pick that waits for the game to close, or
 * cannot tell when it lands, is not announced.
 */
export const heroSkinLooks = ({
  hero,
  mode,
  skinIds,
  installedIds,
  pick,
  benchRuns,
  loaded,
  shown,
  hotSwapStatus,
}: HeroSkinLooksInput): HeroSkinLooks => {
  const state = wardrobeHeroLook({
    hero,
    skinIds,
    installedIds,
    sources: undefined,
    pick,
    benchRuns,
    loaded,
    shown,
  });
  const wornId =
    state.cards.find((card) => card.now && card.remoteId !== null)?.remoteId ??
    null;
  if (mode !== "nextMatch" || !state.pending || benchRuns || !pick) {
    return { wornId, next: null };
  }
  const status = wardrobePickStatus({
    mode,
    hero,
    applying: false,
    putOn: null,
    pending: true,
    live: state.live,
    hotSwapStatus,
  });
  const timing = pendingPickTiming(
    status,
    status !== null && pickWaitsForClose(status, hotSwapStatus),
  );
  return {
    wornId,
    next:
      timing === "nextMatch" || timing === "hideout"
        ? { remoteId: pick, timing }
        : null,
  };
};
