import { describe, expect, it, mock } from "bun:test";
import type { Loadout } from "@deadlock-mods/shared";
import { ModCategory } from "@/lib/constants";
import { placeholderModFromManifest } from "@/lib/store/utils/manifest-install-state";
import { type LocalMod, type ModDownloadItem, ModStatus } from "@/types/mods";

mock.module("@/lib/plugins", () => ({ getPlugins: () => [] }));
mock.module("@/hooks/use-install-with-collection", () => ({
  default: () => undefined,
}));
mock.module("@/lib/sync/use-sync-auth", () => ({
  subscribeSyncLoginResults: () => () => undefined,
}));
mock.module("@deadlock-mods/ui/components/sonner", () => ({
  toast: Object.assign(() => undefined, {
    success: () => undefined,
    error: () => undefined,
    info: () => undefined,
    warning: () => undefined,
    dismiss: () => undefined,
  }),
}));
const warn = mock((_message: string) => undefined);
const log = {
  withMetadata: () => log,
  withError: () => log,
  warn,
  info: () => undefined,
  error: () => undefined,
};
const actualLogger = await import("@/lib/logger");
mock.module("@/lib/logger", () => ({
  ...actualLogger,
  default: log,
  createLogger: () => log,
}));
const actualClient = await import("@/lib/client");
mock.module("@/lib/client", () => ({
  ...actualClient,
  queryClient: { fetchQuery: async () => ({ signedIn: true }) },
}));
const actualCommands = await import("@/lib/tauri-commands");
mock.module("@/lib/tauri-commands", () => ({
  ...actualCommands,
  readProfileVpkManifest: async () => {
    throw new Error("manifest locked");
  },
}));

const { syncLoadout } = await import("./use-publish-loadout");
const { usePersistedStore } = await import("@/lib/store");

const file = (name: string): ModDownloadItem => ({
  name,
  url: `https://files.example/${name}`,
  size: 1,
  createdAt: null,
  updatedAt: null,
  md5Checksum: null,
});

const skin: LocalMod = {
  ...placeholderModFromManifest(
    "42",
    {
      enabled: true,
      shard: 0,
      currentVpks: ["pak01_dir.vpk"],
      disabledVpks: [],
      originalVpkNames: ["pak01_dir.vpk"],
    },
    ["pak01_dir.vpk"],
  ),
  category: ModCategory.SKINS,
  heroOverride: "Haze",
  status: ModStatus.Installed,
  downloads: [file("haze.zip"), file("haze_alt.zip")],
  selectedDownloads: [file("haze_alt.zip")],
  installedFileTree: {
    files: [
      {
        name: "pak01_dir.vpk",
        path: "pak01_dir.vpk",
        size: 1,
        is_selected: true,
        archive_name: "haze.zip",
      },
    ],
    total_files: 1,
    has_multiple_files: false,
  },
};

describe("syncLoadout", () => {
  it("publishes the recorded file choice when the profile manifest cannot be read, logging it once", async () => {
    const { activeProfileId, profiles } = usePersistedStore.getState();
    const profile = profiles[activeProfileId];
    if (!profile) throw new Error("No active profile");
    usePersistedStore.setState({
      syncServerUrl: "https://sync.example",
      shareSkins: true,
      localMods: [skin],
      profiles: {
        ...profiles,
        [activeProfileId]: { ...profile, mods: [skin] },
      },
    });
    usePersistedStore.getState().setModEnabledInCurrentProfile("42", true);
    const published: Loadout[] = [];
    const publish = async ({ loadout }: { loadout: Loadout }) => {
      published.push(loadout);
    };

    await syncLoadout(new Map(), publish);
    await syncLoadout(new Map(), publish);

    const expected: Loadout = {
      version: "1",
      heroes: [
        {
          heroKey: "Haze",
          mods: [
            {
              remoteId: "42",
              submissionType: "mod",
              selectedFiles: ["haze_alt.zip"],
            },
          ],
        },
      ],
    };
    expect(published).toEqual([expected, expected]);
    expect(
      warn.mock.calls.filter(([message]) => message.includes("manifest")),
    ).toHaveLength(1);
  });
});
