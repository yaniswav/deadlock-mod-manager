import { beforeEach, describe, expect, it, mock } from "bun:test";
import type { ServerBrowserEntry } from "@deadlock-mods/shared";
import { renderToStaticMarkup } from "react-dom/server";

const steps: string[] = [];
let gameRunning = false;
let refreshFails = false;

mock.module("@deadlock-mods/ui/components/sonner", () => ({ toast: {} }));
mock.module("@/lib/plugins", () => ({ getPlugins: () => [] }));
const actualI18n = await import("react-i18next");
mock.module("react-i18next", () => ({
  ...actualI18n,
  useTranslation: () => ({ t: (key: string) => key }),
}));

let join: (variables: {
  server: ServerBrowserEntry;
  password: string;
  keepActiveProfile: boolean;
  requirements: never[];
  needsMods: boolean;
}) => Promise<{ kind: string }>;
const actualQuery = await import("@tanstack/react-query");
mock.module("@tanstack/react-query", () => ({
  ...actualQuery,
  useQueryClient: () => ({ invalidateQueries: async () => undefined }),
  useMutation: (options: { mutationFn: typeof join }) => {
    join = options.mutationFn;
    return options;
  },
}));
mock.module("@/components/providers/alert-dialog", () => ({
  useConfirm: () => async () => false,
}));
mock.module("@/components/server-browser/server-join/join-action", () => ({
  joinServer: async () => {
    steps.push("join");
    return { kind: "launched" };
  },
}));
mock.module("@/hooks/use-mod-health", () => ({
  useRefreshModFixes: () => ({
    mutateAsync: async () => {
      steps.push("fixes");
      if (refreshFails) throw new Error("in use");
    },
  }),
}));
mock.module("@/lib/gameinfo", () => ({
  restoreProfileGameinfo: async () => false,
}));
mock.module("@/lib/gameinfo-auto-reset", () => ({
  pauseGameinfoAutoReset: () => () => undefined,
}));
const actualJoinToast = await import("@/lib/server-join-toast");
mock.module("@/lib/server-join-toast", () => ({
  ...actualJoinToast,
  startJoinToast: () => undefined,
}));
mock.module("@/lib/launch-options", () => ({
  getAdditionalArgs: async () => "",
}));
const actualCommands = await import("@/lib/tauri-commands");
mock.module("@/lib/tauri-commands", () => ({
  ...actualCommands,
  isGameRunning: async () => gameRunning,
}));
mock.module("@/lib/squads/use-squads-launch", () => ({
  useSquadsLaunch: () => ({
    keepStaleHudOut: async () => {
      steps.push("hud");
    },
  }),
}));

const { useJoinServer } = await import("./use-join-server");

const server: ServerBrowserEntry = {
  id: "srv1",
  name: "Test Server",
  ip: "203.0.113.10",
  port: 27015,
  visibility: "public",
  password_protected: false,
  connect_code: "203.0.113.10:27015",
  gateway_url: "",
  player_count: 0,
  max_players: 12,
  map: "default_map",
  game_mode: "ad_hoc",
  version: "",
  players: [],
  mods: [],
  required_mods: [],
  last_seen: "2026-01-01T00:00:00.000Z",
  auth_required: false,
  auth_providers: [],
  source_relay: "test-relay",
  managed_content: false,
};

const Probe = () => {
  useJoinServer(
    {
      stage: async () => {
        steps.push("stage");
        return {
          serverId: server.id,
          folderName: "server_1",
          requiredModIds: [],
          lastUsed: "2026-12-26T00:00:00.000Z",
          layered: true,
        };
      },
    },
    { hidesErrorToast: () => false },
  );
  return null;
};

const run = (needsMods: boolean, keepActiveProfile = true) =>
  join({
    server,
    password: "",
    keepActiveProfile,
    requirements: [],
    needsMods,
  });

describe("mod fixes when joining a server", () => {
  beforeEach(() => {
    steps.length = 0;
    gameRunning = false;
    refreshFails = false;
    renderToStaticMarkup(<Probe />);
  });

  it("brings them up to date before the game starts", async () => {
    await run(false);
    expect(steps).toEqual(["hud", "fixes", "join"]);
  });

  it("does so after staging, once nothing else changes the mods", async () => {
    await run(true);
    expect(steps).toEqual(["stage", "hud", "fixes", "join"]);
  });

  it("skips them when the player's own mods stay out", async () => {
    await run(true, false);
    expect(steps).toEqual(["stage", "hud", "join"]);
  });

  it("joins anyway when they cannot be updated", async () => {
    refreshFails = true;
    expect((await run(false)).kind).toBe("launched");
  });

  it("leaves them alone while the game runs", async () => {
    gameRunning = true;
    await run(false);
    expect(steps).toEqual(["join"]);
  });
});
