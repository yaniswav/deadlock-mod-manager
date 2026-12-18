import { beforeEach, describe, expect, it, mock } from "bun:test";
import { createInstance } from "i18next";
import type { OwnSkinSource } from "@/lib/squads/wardrobe";
import { type LocalMod, ModStatus } from "@/types/mods";

const noop = () => undefined;
const loggerMock = {
  withMetadata() {
    return this;
  },
  withError() {
    return this;
  },
  warn: noop,
  error: noop,
  info: noop,
  debug: noop,
  trace: noop,
};
mock.module("@tauri-apps/plugin-store", () => ({
  getStore: async () => ({
    get: async () => undefined,
    set: async () => {},
    delete: async () => {},
  }),
}));
mock.module("@/lib/logger", () => ({
  createLogger: () => loggerMock,
  default: loggerMock,
}));
mock.module("@tauri-apps/plugin-log", () => ({
  debug: noop,
  error: noop,
  info: noop,
  trace: noop,
  warn: noop,
}));
mock.module("@tauri-apps/plugin-os", () => ({ platform: () => "windows" }));
const core = await import("@tauri-apps/api/core");
mock.module("@tauri-apps/api/core", () => ({
  ...core,
  invoke: async () => true,
}));
mock.module("@/lib/plugins", () => ({ getPlugins: () => [] }));
const toasts: string[] = [];
const addToast = (message: string) => toasts.push(message);
mock.module("@deadlock-mods/ui/components/sonner", () => ({
  toast: { info: addToast, warning: addToast, success: addToast },
}));
const hotSwap = await import("@/lib/squads/hot-swap");
let whileResolving: () => void = noop;
mock.module("@/lib/squads/hot-swap", () => ({
  ...hotSwap,
  swappableOwnSkins: async (remoteIds: readonly string[]) => {
    whileResolving();
    return new Map<string, OwnSkinSource>(
      remoteIds.map((remoteId) => [remoteId, { source: "library" }]),
    );
  },
}));

const { applyVoteResult } = await import("./apply-vote-result");
const { closeUnreportedVote } = await import("./close-unreported-vote");
const { openGroupVote } = await import("./vote-group");
const { usePersistedStore } = await import("@/lib/store");
const { openVote } = await import("./vote");
const { useStreamVote } = await import("./vote-store");
const { useStreamVoteTallies } = await import("./vote-tallies");

const i18n = createInstance();
await i18n.init({ resources: {} });

const skin = (remoteId: string, isNSFW = false): LocalMod => ({
  id: remoteId,
  remoteId,
  name: `Skin ${remoteId}`,
  description: null,
  remoteUrl: `https://gamebanana.com/mods/${remoteId}`,
  category: "Skins",
  likes: 0,
  author: "Fixture",
  modAuthorId: null,
  downloadable: true,
  remoteAddedAt: new Date(0),
  remoteUpdatedAt: new Date(0),
  tags: [],
  images: [],
  hero: "Haze",
  isAudio: false,
  isMap: false,
  audioUrl: null,
  downloadCount: 0,
  isNSFW,
  isObsolete: false,
  isBlacklisted: false,
  blacklistReason: null,
  blacklistedAt: null,
  blacklistedBy: null,
  filesUpdatedAt: null,
  metadata: null,
  dependencies: null,
  overrides: null,
  createdAt: null,
  updatedAt: null,
  status: ModStatus.Downloaded,
});

const pickedSkin = () =>
  usePersistedStore.getState().ownSkinPicks.map((pick) => pick.remoteId);

const open = (champion = false) =>
  useStreamVote.setState({
    vote: openVote({
      id: "v",
      heroKey: "Haze",
      remoteIds: ["1", "2", "3"],
      durationS: 60,
      now: Date.now(),
      champion,
    }),
  });

const apply = (tallies: number[]) =>
  applyVoteResult({ voteId: "v", tallies }, i18n.t);

beforeEach(() => {
  toasts.length = 0;
  whileResolving = noop;
  useStreamVoteTallies.setState({ counted: {} });
  usePersistedStore.setState({
    hotSwapEnabled: true,
    isSwitching: false,
    ownSkinPicks: [],
    streamChatPicks: {},
    localMods: [skin("1"), skin("2"), skin("3")],
  });
});

describe("applyVoteResult", () => {
  it("applies the fuller count when a reloaded page reports fewer votes", async () => {
    open();
    useStreamVoteTallies.setState({
      counted: { v: { voteId: "v", tallies: [0, 200, 0] } },
    });

    await apply([0, 0, 3]);

    expect(pickedSkin()).toEqual(["2"]);
  });

  it("keeps the current skin on a tie between two others", async () => {
    open(true);

    await apply([1, 5, 5]);

    expect(pickedSkin()).toEqual([]);
    expect(toasts).toEqual(["streamOverlay.vote.kept"]);
  });

  it("announces no win when the profile changed while the skin was checked", async () => {
    open();
    whileResolving = () => usePersistedStore.setState({ isSwitching: true });

    await apply([0, 4, 0]);

    expect(pickedSkin()).toEqual([]);
    expect(usePersistedStore.getState().streamChatPicks).toEqual({});
    expect(toasts).toEqual(["streamOverlay.vote.rejected.profileSwitched"]);
  });

  it("does not put on a skin flagged NSFW during the vote", async () => {
    open();
    usePersistedStore.setState({
      localMods: [skin("1"), skin("2", true), skin("3")],
    });

    await apply([0, 4, 0]);

    expect(pickedSkin()).toEqual([]);
    expect(toasts).toEqual(["streamOverlay.vote.rejected.notASkin"]);
  });
});

describe("closeUnreportedVote", () => {
  const heroVote = (heroKey: string) => ({
    heroKey,
    remoteIds: ["1", "2"],
    champion: false,
  });
  const group = (restored: boolean) => {
    const vote = openGroupVote({
      id: "g",
      lead: heroVote("Haze"),
      heroes: [heroVote("Haze"), heroVote("Wraith")],
      durationS: 60,
      now: Date.now(),
    });
    return restored ? { ...vote, restored: true } : vote;
  };

  it.each([false, true])(
    "applies the hero chat voted for and names the one without votes (restored: %p)",
    async (restored) => {
      const vote = group(restored);
      useStreamVote.setState({ vote });
      useStreamVoteTallies.setState({
        counted: { "g:Haze": { voteId: "g:Haze", tallies: [1, 4] } },
      });

      closeUnreportedVote(vote, i18n.t);
      await Bun.sleep(0);

      expect(useStreamVote.getState().vote).toBeNull();
      expect(pickedSkin()).toEqual(["2"]);
      expect(toasts).toContain("streamOverlay.vote.heroNoVotes");
      expect(toasts).not.toContain("streamOverlay.vote.rejected.expired");
    },
  );

  it("applies a single vote's running count without saying nobody voted", async () => {
    open();
    useStreamVoteTallies.setState({
      counted: { v: { voteId: "v", tallies: [0, 4, 1] } },
    });
    const { vote } = useStreamVote.getState();
    if (!vote) throw new Error("No open vote");

    closeUnreportedVote(vote, i18n.t);
    await Bun.sleep(0);

    expect(pickedSkin()).toEqual(["2"]);
    expect(toasts).not.toContain("streamOverlay.vote.noVotes");
  });
});
