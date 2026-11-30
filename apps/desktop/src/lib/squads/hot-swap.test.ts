import { beforeEach, describe, expect, it, mock } from "bun:test";
import type { SquadsOverlayOutcome } from "@/types/generated/SquadsOverlayOutcome";
import type { SquadsOverlaySkin } from "@/types/generated/SquadsOverlaySkin";
import { ModStatus } from "@/types/mods";
import type { HotSwapSkin } from "./hot-swap-skins";

const applied: string[][] = [];
let removals = 0;
let unavailable = new Set<string>();
let duringApply = () => {};
let removalFails = false;

mock.module("@/lib/store", () => ({
  usePersistedStore: {
    getState: () => ({
      gamePath: "game",
      hotSwapEnabled: true,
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
    duringApply();
    const missing = skins.find((skin) => unavailable.has(skin.modId));
    return missing
      ? {
          status: "refused",
          reason: { kind: "missingSkin", modId: missing.modId },
        }
      : { status: skins.length > 0 ? "applied" : "removed" };
  },
  removalCount: () => removals,
  removeSquadsOverlays: async (): Promise<SquadsOverlayOutcome | null> => {
    removals++;
    return removalFails ? null : { status: "removed" };
  },
}));
mock.module("@/hooks/use-unattended-mod-swap", () => ({
  silentFileTree: async () => null,
}));
mock.module("./reception", () => ({ receptionSession: { chosen: new Map() } }));
mock.module("@/lib/tauri-commands", () => ({
  getProfileVpkSnapshot: async () => ({ manifest: undefined }),
}));

const { removeNextMatchSkins, updateNextMatch, useHotSwapStatus } =
  await import("./hot-swap");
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
    duringApply = () => {};
    removalFails = false;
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
      "hotSwapSkinWaits:Vindicta",
    ]);
  });

  it("says which skins wait for a download, even with none to show", async () => {
    await updateNextMatch(true, true, next([], [skin("Haze", "c")]));

    expect({ applied, removals, activity: activity() }).toEqual({
      applied: [],
      removals: 1,
      activity: ["hotSwapNeedsDownload:Haze"],
    });
    expect(useHotSwapStatus.getState().status).toEqual({
      kind: "needsDownload",
    });
  });

  it("shows nothing rather than an empty set when every skin is missing", async () => {
    unavailable = new Set(["a", "b"]);

    await updateNextMatch(
      true,
      true,
      next([skin("Haze", "a"), skin("Vindicta", "b")]),
    );

    expect({ applied, removals, activity: activity() }).toEqual({
      applied: [["a", "b"], ["b"]],
      removals: 1,
      activity: ["hotSwapSkinWaits:Haze", "hotSwapSkinWaits:Vindicta"],
    });
    expect(useHotSwapStatus.getState().status).toEqual({ kind: "nothing" });
  });

  it("takes its skins back out when a removal ran during the apply", async () => {
    duringApply = () => {
      removals++;
    };

    await updateNextMatch(true, true, next([skin("Haze", "a")]));

    expect({ applied, removals, activity: activity() }).toEqual({
      applied: [["a"]],
      removals: 2,
      activity: [],
    });
    expect(useHotSwapStatus.getState().status).toBeNull();
  });

  it("keeps the deferred installs waiting while a removal fails", async () => {
    removalFails = true;

    expect(await removeNextMatchSkins()).toBe(false);
    expect(useHotSwapStatus.getState().status).toEqual({ kind: "failed" });
  });

  it("announces a skin once across rebuilds", async () => {
    await updateNextMatch(true, true, next([skin("Haze", "a")]));
    await updateNextMatch(
      true,
      true,
      next([skin("Haze", "a"), skin("Vindicta", "b")]),
    );

    expect(activity()).toEqual([
      "hotSwapApplied:Haze",
      "hotSwapApplied:Vindicta",
    ]);
  });

  it("only removes once the option is off", async () => {
    await updateNextMatch(true, false, next([skin("Haze", "a")]));

    expect({ applied, removals }).toEqual({ applied: [], removals: 1 });
  });
});
