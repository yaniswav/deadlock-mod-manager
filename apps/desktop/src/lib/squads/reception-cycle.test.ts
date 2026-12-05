import { beforeEach, describe, expect, it, mock } from "bun:test";
import type { CatalogSyncStatusDto } from "@/types/generated/CatalogSyncStatusDto";
import type { NextMatchSkins } from "./hot-swap";

const steps: string[] = [];
let gameRunning = false;
let removalWorks = true;
let isSwitching = false;

const swap = {
  uninstallMod: async () => true,
  installMod: async () => true,
};

mock.module("@/lib/store", () => ({
  usePersistedStore: {
    getState: () => ({
      bisectSession: null,
      isSwitching,
      syncServerUrl: null,
      friendSkinRecords: [],
      hotSwapEnabled: true,
    }),
  },
}));
mock.module("@/lib/store/storage", () => ({
  storageReady: async () => ({ ok: true }),
  confirmPendingWrites: async () => {},
}));
mock.module("@/lib/tauri-commands", () => ({
  isGameRunning: async () => gameRunning,
  getProfileVpkSnapshot: async () => ({ manifest: undefined }),
}));
mock.module("@deadlock-mods/ui/components/sonner", () => ({
  toast: { warning: () => {} },
}));
mock.module("@/lib/i18n", () => ({ default: { t: (key: string) => key } }));
mock.module("@/hooks/use-download", () => ({ queueModDownload: () => {} }));
mock.module("@/lib/sync/sync-client", () => ({
  getSyncLoginStatus: async () => ({ signedIn: false, steamId: null }),
  syncLoginStatusKey: (origin: string) => ["sync-login", origin],
}));
mock.module("./squads-api", () => ({ listSquads: async () => [] }));
mock.module("./use-squads", () => ({
  SQUADS_POLL_INTERVAL_MS: 60_000,
  squadsKey: (origin: string) => ["squads", origin],
}));
mock.module("@/hooks/use-unattended-mod-swap", () => ({
  dependentsOf: () => [],
  silentFileTreeOrDisabled: async () => null,
}));
mock.module("./hot-swap", () => ({
  NO_FRIEND_SKINS: { skins: { ready: [], notDownloaded: [] } },
  removeNextMatchSkins: async () => {
    steps.push("remove next-match skins");
    return removalWorks;
  },
  updateNextMatch: async (
    running: boolean,
    _enabled: boolean,
    next: NextMatchSkins | null,
    blocked: boolean,
  ) => {
    steps.push(
      `next match: running=${running} known=${next !== null} blocked=${blocked}`,
    );
  },
}));
mock.module("./squads-hud-library", () => ({
  cleanUpSquadsHud: async () => {
    steps.push("clean up icon HUD");
  },
}));
mock.module("./own-skin-picks", () => ({
  applyOwnSkinPicks: async (
    _swap: typeof swap,
    mayChangeFiles: () => boolean,
  ) => {
    steps.push(`own picks: may change files=${mayChangeFiles()}`);
  },
  releaseHeldOffers: () => {},
}));

let catalogStatus: Pick<CatalogSyncStatusDto, "available" | "lastFullSyncAt"> =
  {
    available: true,
    lastFullSyncAt: null,
  };
mock.module("@/lib/gamebanana-catalog", () => ({
  CATALOG_QUERY_DEFAULTS: {},
  getGameBananaCatalogDownloads: async () => ({ downloads: [], count: 0 }),
  inspectGameBananaCatalog: async () => catalogStatus,
  queryGameBananaCatalog: async ({ favorites }: { favorites: string[] }) => ({
    items: favorites
      .filter((remoteId) => remoteId === "listed")
      .map((remoteId) => ({ remoteId })),
  }),
}));

const { lookUpCatalog, receptionCycle, squadDownloadOptions } =
  await import("./reception-cycle");
const { requestReception, setReceptionCycle } = await import("./reception");

describe("receptionCycle", () => {
  beforeEach(() => {
    steps.length = 0;
    gameRunning = false;
    removalWorks = true;
    isSwitching = false;
  });

  it("after the game closes, removes the next-match file, then puts on the picks, then plans", async () => {
    await receptionCycle("gameClosed", undefined, swap);

    expect(steps).toEqual([
      "clean up icon HUD",
      "remove next-match skins",
      "own picks: may change files=true",
      "next match: running=false known=true blocked=false",
    ]);
  });

  it("keeps the picks while the next-match file cannot be removed", async () => {
    removalWorks = false;

    await receptionCycle("gameClosed", undefined, swap);

    expect(steps).toEqual(["clean up icon HUD", "remove next-match skins"]);
  });

  it("leaves the picks for the next match while the game runs", async () => {
    gameRunning = true;

    await receptionCycle("change", undefined, swap);

    expect(steps).toEqual([
      "clean up icon HUD",
      "next match: running=true known=true blocked=false",
    ]);
  });

  it("tells a blocked cycle's picks to wait", async () => {
    gameRunning = true;
    isSwitching = true;

    await receptionCycle("change", undefined, swap);

    expect(steps).toEqual([
      "clean up icon HUD",
      "next match: running=true known=false blocked=true",
    ]);
  });

  it("plans again once a download started while the game runs lands, so it can show from a later match", async () => {
    const cycles: string[] = [];
    setReceptionCycle(async (trigger) => {
      cycles.push(trigger);
    });
    const midGame = squadDownloadOptions([], "profile", true);
    const closed = squadDownloadOptions([], "profile", false);

    expect([midGame.forSquad, closed.forSquad]).toEqual([true, true]);
    expect(closed.onComplete).toBeUndefined();
    midGame.onComplete?.();
    await requestReception("poll");
    expect(cycles).toEqual(["change"]);
    setReceptionCycle(null);
  });
});

describe("lookUpCatalog", () => {
  it("reads a catalog that never finished a full sync, marked incomplete", async () => {
    catalogStatus = { available: true, lastFullSyncAt: null };

    const lookup = await lookUpCatalog(["listed", "absent"]);

    expect(lookup?.complete).toBe(false);
    expect([...(lookup?.mods.keys() ?? [])]).toEqual(["listed"]);
  });

  it("marks the lookup complete once a full sync finished", async () => {
    catalogStatus = {
      available: true,
      lastFullSyncAt: 1_764_547_200,
    };

    expect((await lookUpCatalog(["listed"]))?.complete).toBe(true);
  });

  it("gives nothing while the catalog is unavailable", async () => {
    catalogStatus = { available: false, lastFullSyncAt: null };

    expect(await lookUpCatalog(["listed"])).toBeNull();
  });
});
