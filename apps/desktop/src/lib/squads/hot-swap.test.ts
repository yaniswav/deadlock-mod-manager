import { beforeEach, describe, expect, it, mock } from "bun:test";
import type { SquadsOverlayOutcome } from "@/types/generated/SquadsOverlayOutcome";
import type { SquadsOverlaySkin } from "@/types/generated/SquadsOverlaySkin";
import { ModStatus } from "@/types/mods";
import type { HotSwapSkin } from "./hot-swap-skins";

const applied: string[][] = [];
let removals = 0;
let unavailable = new Set<string>();

mock.module("@/lib/store", () => ({
  usePersistedStore: {
    getState: () => ({
      gamePath: "game",
      localMods: ["a", "b"].map((remoteId) => ({
        remoteId,
        status: ModStatus.Installed,
      })),
    }),
  },
}));
mock.module("./next-match-commands", () => ({
  applySquadsOverlay: async (
    skins: SquadsOverlaySkin[],
  ): Promise<SquadsOverlayOutcome> => {
    applied.push(skins.map((skin) => skin.modId));
    const missing = skins.find((skin) => unavailable.has(skin.modId));
    return missing
      ? {
          status: "refused",
          reason: { kind: "missingSkin", modId: missing.modId },
        }
      : { status: skins.length > 0 ? "applied" : "removed" };
  },
  removeSquadsOverlays: async (): Promise<SquadsOverlayOutcome> => {
    removals++;
    return { status: "removed" };
  },
}));
mock.module("@/hooks/use-unattended-mod-swap", () => ({
  silentFileTree: async () => null,
}));
mock.module("./reception", () => ({ receptionSession: { chosen: new Map() } }));
mock.module("@/lib/tauri-commands", () => ({
  getProfileVpkSnapshot: async () => ({ manifest: undefined }),
}));

const { updateNextMatch, useHotSwapStatus } = await import("./hot-swap");
const { useSquadActivity } = await import("./squad-activity");

const skin = (heroKey: string, remoteId: string): HotSwapSkin => ({
  heroKey,
  memberId: `${remoteId}-friend`,
  mod: { remoteId, submissionType: "mod" },
});

const next = (ready: HotSwapSkin[], notDownloaded: HotSwapSkin[] = []) => ({
  skins: { ready, notDownloaded },
  memberNames: new Map<string, string>(),
  profileFolder: null,
});

const activity = () =>
  useSquadActivity
    .getState()
    .events.map((event) => `${event.kind}:${event.heroKey}`)
    .sort();

describe("updateNextMatch", () => {
  beforeEach(() => {
    applied.length = 0;
    removals = 0;
    unavailable = new Set();
    useSquadActivity.setState({ events: [] });
    useHotSwapStatus.setState({ status: null });
  });

  it("drops a skin the profile cannot provide and shows the others", async () => {
    unavailable = new Set(["b"]);

    await updateNextMatch(
      true,
      true,
      next([skin("Haze", "a"), skin("Vindicta", "b")]),
    );

    expect(applied).toEqual([["a", "b"], ["a"]]);
    expect(useHotSwapStatus.getState().status).toMatchObject({
      kind: "applied",
      heroes: ["Haze"],
    });
    expect(activity()).toEqual([
      "hotSwapApplied:Haze",
      "hotSwapRefused:Vindicta",
    ]);
  });

  it("says which skins wait for a download, even with none to show", async () => {
    await updateNextMatch(true, true, next([], [skin("Haze", "c")]));

    expect({ applied, removals, activity: activity() }).toEqual({
      applied: [],
      removals: 1,
      activity: ["hotSwapNeedsDownload:Haze"],
    });
  });

  it("only removes once the option is off", async () => {
    await updateNextMatch(true, false, next([skin("Haze", "a")]));

    expect({ applied, removals }).toEqual({ applied: [], removals: 1 });
  });
});
