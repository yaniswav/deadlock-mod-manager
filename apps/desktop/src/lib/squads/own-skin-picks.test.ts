import { beforeEach, describe, expect, it, mock } from "bun:test";
import { ModCategory } from "@/lib/constants";
import type { OwnSkinPick } from "@/lib/store/slices/sync-server";
import { placeholderModFromManifest } from "@/lib/store/utils/manifest-install-state";
import { type LocalMod, ModStatus } from "@/types/mods";
import { createProfileId, type VpkManifestEntry } from "@/types/profiles";
import type { ProvenanceRecord } from "./provenance";
import { dismissedKey } from "./reconcile";
import type { SquadProposal } from "./reception";

const PROFILE = createProfileId("default");
const OTHER = createProfileId("other");

const DISABLED: VpkManifestEntry = {
  enabled: false,
  shard: 0,
  currentVpks: [],
  disabledVpks: [],
  originalVpkNames: [],
};

const skin = (
  remoteId: string,
  status: ModStatus,
  usesCriticalPaths = false,
): LocalMod => ({
  ...placeholderModFromManifest(remoteId, DISABLED, []),
  heroOverride: "Haze",
  category: ModCategory.SKINS,
  status,
  usesCriticalPaths,
});

type FakeState = {
  activeProfileId: typeof PROFILE;
  ownSkinPicks: OwnSkinPick[];
  localMods: LocalMod[];
  friendSkinRecords: ProvenanceRecord[];
  dismissed: string[];
};

let state: FakeState;
let proposals: SquadProposal[] = [];
const calls: string[] = [];
let installWorks = true;

const store = {
  getState: () => ({
    ...state,
    getActiveProfile: () => undefined,
    clearOwnSkinPicks: () => {
      state.ownSkinPicks = [];
    },
    dropFriendSkinRecord: (record: ProvenanceRecord) => {
      state.friendSkinRecords = state.friendSkinRecords.filter(
        (kept) => kept !== record,
      );
    },
    dismissFriendSkin: (key: string) => {
      state.dismissed.push(key);
    },
  }),
};

mock.module("@/lib/store", () => ({ usePersistedStore: store }));
mock.module("@/lib/tauri-commands", () => ({
  getProfileVpkSnapshot: async () => ({ manifest: undefined }),
}));
mock.module("@/hooks/use-unattended-mod-swap", () => ({
  silentFileTree: async (mod: LocalMod) =>
    mod.remoteId === "needs-a-pick"
      ? null
      : { files: [], total_files: 0, has_multiple_files: false },
  dependentsOf: () => [],
}));
mock.module("./reception", () => ({
  changingFiles: (unit: () => Promise<void>) => unit(),
  settleProposal: () => {},
  useSquadProposals: { getState: () => ({ proposals }) },
}));

const { applyOwnSkinPicks } = await import("./own-skin-picks");

const swap = {
  uninstallMod: async (mod: LocalMod) => {
    calls.push(`uninstall:${mod.remoteId}`);
    return true;
  },
  installMod: async (mod: LocalMod) => {
    calls.push(`install:${mod.remoteId}`);
    return installWorks;
  },
};

const pick = (
  remoteId: string | null,
  profileId = PROFILE,
  heroKey = "Haze",
): OwnSkinPick => ({ profileId, heroKey, remoteId });

const friendRecord: ProvenanceRecord = {
  profileId: PROFILE,
  heroKey: "Haze",
  memberId: "alice",
  placedRemoteId: "friend-haze",
  displacedRemoteIds: ["haze-launch"],
  swapPending: true,
};

describe("applyOwnSkinPicks", () => {
  beforeEach(() => {
    calls.length = 0;
    installWorks = true;
    proposals = [];
    state = {
      activeProfileId: PROFILE,
      ownSkinPicks: [],
      localMods: [
        skin("haze-launch", ModStatus.Installed),
        skin("own-haze", ModStatus.Downloaded),
        skin("needs-a-pick", ModStatus.Downloaded),
        skin("critical", ModStatus.Downloaded, true),
      ],
      friendSkinRecords: [],
      dismissed: [],
    };
  });

  it("puts the pick on as My Mods would and clears every profile's picks", async () => {
    state.ownSkinPicks = [
      pick("own-haze"),
      pick("own-haze", OTHER, "Vindicta"),
    ];

    await applyOwnSkinPicks(swap, () => true);

    expect(calls).toEqual(["uninstall:haze-launch", "install:own-haze"]);
    expect(state.ownSkinPicks).toEqual([]);
  });

  it("takes the hero's skin off for the game's own look and lets no friend skin take it back", async () => {
    state.ownSkinPicks = [pick(null)];
    state.friendSkinRecords = [friendRecord];
    proposals = [
      {
        key: "propose",
        profileId: PROFILE,
        memberId: "bob",
        memberName: "Bob",
        heroKey: "Haze",
        remoteId: "bob-haze",
        modName: "Bob's Haze",
        replacesOwnSkin: false,
      },
    ];

    await applyOwnSkinPicks(swap, () => true);

    expect(calls).toEqual(["uninstall:haze-launch"]);
    expect(state.friendSkinRecords).toEqual([]);
    expect(state.dismissed).toEqual([
      dismissedKey("alice", "Haze", "friend-haze"),
      dismissedKey("bob", "Haze", "bob-haze"),
    ]);
  });

  it("keeps the record of a friend's skin the user picks back", async () => {
    state.localMods = [skin("friend-haze", ModStatus.Installed)];
    state.ownSkinPicks = [pick("friend-haze")];
    state.friendSkinRecords = [{ ...friendRecord, swapPending: false }];

    await applyOwnSkinPicks(swap, () => true);

    expect(calls).toEqual([]);
    expect(state.friendSkinRecords).toHaveLength(1);
    expect(state.dismissed).toEqual([]);
  });

  it("tries a pick once, keeping friend skins when it fails", async () => {
    installWorks = false;
    state.ownSkinPicks = [pick("own-haze")];
    state.friendSkinRecords = [friendRecord];

    await applyOwnSkinPicks(swap, () => true);

    expect(calls).toEqual(["uninstall:haze-launch", "install:own-haze"]);
    expect(state.ownSkinPicks).toEqual([]);
    expect(state.friendSkinRecords).toEqual([friendRecord]);
  });

  it("leaves alone picks that cannot go on without asking", async () => {
    state.ownSkinPicks = [
      pick("needs-a-pick"),
      pick("critical", PROFILE, "Vindicta"),
      pick("gone", PROFILE, "Lash"),
    ];

    await applyOwnSkinPicks(swap, () => true);

    expect(calls).toEqual([]);
    expect(state.ownSkinPicks).toEqual([]);
  });

  it("keeps the picks while files may not change", async () => {
    state.ownSkinPicks = [pick("own-haze")];

    await applyOwnSkinPicks(swap, () => false);

    expect(calls).toEqual([]);
    expect(state.ownSkinPicks).toEqual([pick("own-haze")]);
  });
});
