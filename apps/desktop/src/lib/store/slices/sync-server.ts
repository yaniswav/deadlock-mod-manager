import { MAX_MAIN_HEROES, type NSFWSettings } from "@deadlock-mods/shared";
import type { StateCreator } from "zustand";
import {
  type MainHeroPriority,
  type MainPriorities,
  pruneMainPriorities,
} from "@/lib/squads/main-priorities";
import { type ProvenanceRecord, sameRecord } from "@/lib/squads/provenance";

export const RECEPTION_MODES = ["ignore", "ask", "auto"] as const;
export type ReceptionMode = (typeof RECEPTION_MODES)[number];

const DEFAULT_RECEPTION_MODE: ReceptionMode = "ask";

export const isReceptionMode = (value: string): value is ReceptionMode =>
  RECEPTION_MODES.some((mode) => mode === value);

export const LAUNCH_MISSING_SKINS = ["ask", "download", "skip"] as const;
export type LaunchMissingSkins = (typeof LAUNCH_MISSING_SKINS)[number];

export const isLaunchMissingSkins = (
  value: string,
): value is LaunchMissingSkins =>
  LAUNCH_MISSING_SKINS.some((choice) => choice === value);

export type SyncServerState = {
  syncServerUrl: string | null;
  shareSkins: boolean;
  /** Squad members see a playing badge while the game runs; off leaves them only the online dot. */
  showWhenInGame: boolean;
  allowNsfwFromSquads: boolean;
  /** Null until the user answers the first-squad question; until then nothing goes on by itself. */
  receptionDefault: ReceptionMode | null;
  /** Skins of members the server has not seen lately are left off. */
  onlyWhenOnline: boolean;
  /** The name last sent to `syncServerUrl`; null until one is. */
  syncDisplayName: string | null;
  /** How skins from one squad member are received, keyed by `memberReceptionKey`. */
  memberReception: Record<string, ReceptionMode>;
  /** Friend skins placed in each profile, saved before their files change. */
  friendSkinRecords: ProvenanceRecord[];
  /** `dismissedKey`s of friend skins the user ignored or took off. */
  dismissedFriendSkins: Record<string, true>;
  /** Hero keys the user plays; when any are set, only their skins are published. Empty means every hero. */
  mainHeroes: string[];
  /** Raised tiers of `mainHeroes`; a main not listed is at the default tier. */
  mainPriorities: Record<string, MainHeroPriority>;
  /** What a modded launch does when friends' skins it would put on are not on this PC yet. */
  launchMissingSkins: LaunchMissingSkins;
  /** Friends' skins that pass the filters download ahead of any answer; downloading puts nothing on. */
  downloadInBackground: boolean;
  /** Heroes where the user's own skin always stays on: friends' skins are never offered or put on there. */
  keepOwnSkinHeroes: string[];
  /** Heroes outside the roster the user was last warned about; a hero not listed brings the warning back. */
  dismissedOffRosterHeroes: string[];
  /** `squadPickKey`s of squad picks the user ignored. */
  dismissedSquadPicks: Record<string, true>;
  setSyncServerUrl: (url: string | null) => void;
  setShareSkins: (share: boolean) => void;
  setShowWhenInGame: (show: boolean) => void;
  setAllowNsfwFromSquads: (allow: boolean) => void;
  setReceptionDefault: (mode: ReceptionMode) => void;
  setOnlyWhenOnline: (only: boolean) => void;
  setSyncDisplayName: (name: string) => void;
  setMemberReception: (
    squadId: string,
    steamId: string,
    mode: ReceptionMode,
  ) => void;
  /** Pins each member to ask, or to ignore when that is their mode already, so nothing of theirs installs unasked. */
  askBeforeReceiving: (squadId: string, steamIds: readonly string[]) => void;
  /** Adds the record or replaces the one with the same identity. */
  saveFriendSkinRecord: (record: ProvenanceRecord) => void;
  dropFriendSkinRecord: (record: ProvenanceRecord) => void;
  dismissFriendSkin: (key: string) => void;
  forgetFriendSkinDismissals: (keys: readonly string[]) => void;
  /** Omitting `priorities` keeps the tiers of the heroes that stay. */
  setMainHeroes: (
    heroKeys: readonly string[],
    priorities?: MainPriorities,
  ) => void;
  setLaunchMissingSkins: (choice: LaunchMissingSkins) => void;
  setDownloadInBackground: (download: boolean) => void;
  setKeepOwnSkin: (heroKey: string, keep: boolean) => void;
  dismissOffRosterHeroes: (heroKeys: readonly string[]) => void;
  dismissSquadPick: (squadId: string, remoteId: string) => void;
};

export const syncServerDeepMergeKeys =
  [] as const satisfies readonly (keyof SyncServerState)[];

export const memberReceptionKey = (squadId: string, steamId: string): string =>
  `${squadId}:${steamId}`;

export const squadPickKey = (squadId: string, remoteId: string): string =>
  `${squadId}:${remoteId}`;

export const selectMemberReception = (
  state: Pick<SyncServerState, "memberReception" | "receptionDefault">,
  squadId: string,
  steamId: string,
): ReceptionMode => {
  const mode =
    state.memberReception[memberReceptionKey(squadId, steamId)] ??
    state.receptionDefault ??
    DEFAULT_RECEPTION_MODE;
  return state.receptionDefault === null && mode === "auto" ? "ask" : mode;
};

/** Squad skins need the app to show NSFW and the user to have opted in for squads. */
export const selectAllowNsfwFromSquads = (
  state: Pick<SyncServerState, "allowNsfwFromSquads"> & {
    nsfwSettings: Pick<NSFWSettings, "hideNSFW">;
  },
): boolean => state.allowNsfwFromSquads && !state.nsfwSettings.hideNSFW;

export const createSyncServerSlice: StateCreator<
  SyncServerState,
  [],
  [],
  SyncServerState
> = (set) => ({
  syncServerUrl: null,
  shareSkins: false,
  showWhenInGame: true,
  allowNsfwFromSquads: false,
  receptionDefault: null,
  onlyWhenOnline: true,
  syncDisplayName: null,
  memberReception: {},
  friendSkinRecords: [],
  dismissedFriendSkins: {},
  mainHeroes: [],
  mainPriorities: {},
  launchMissingSkins: "download",
  downloadInBackground: true,
  keepOwnSkinHeroes: [],
  dismissedOffRosterHeroes: [],
  dismissedSquadPicks: {},

  // Consent was given for one server operator, so neither sharing, NSFW
  // consent, receiving choices nor the name sent there carries over to another.
  // Records stay: they are how the skins friends placed get taken back off.
  // Main heroes and kept heroes stay too: they are preferences, not consent.
  // A swap the old server's approval started is undone, not finished.
  setSyncServerUrl: (url) =>
    set((state) =>
      url === state.syncServerUrl
        ? state
        : {
            syncServerUrl: url,
            shareSkins: false,
            showWhenInGame: true,
            allowNsfwFromSquads: false,
            receptionDefault: null,
            onlyWhenOnline: true,
            syncDisplayName: null,
            memberReception: {},
            friendSkinRecords: state.friendSkinRecords.map((record) =>
              record.swapPending ? { ...record, restoreOnly: true } : record,
            ),
          },
    ),

  setShareSkins: (share) => set({ shareSkins: share }),

  setShowWhenInGame: (show) => set({ showWhenInGame: show }),

  setAllowNsfwFromSquads: (allow) => set({ allowNsfwFromSquads: allow }),

  setReceptionDefault: (mode) => set({ receptionDefault: mode }),

  setOnlyWhenOnline: (only) => set({ onlyWhenOnline: only }),

  setSyncDisplayName: (name) => set({ syncDisplayName: name }),

  setLaunchMissingSkins: (choice) => set({ launchMissingSkins: choice }),

  setDownloadInBackground: (download) =>
    set({ downloadInBackground: download }),

  setKeepOwnSkin: (heroKey, keep) =>
    set((state) => ({
      keepOwnSkinHeroes: [
        ...state.keepOwnSkinHeroes.filter((hero) => hero !== heroKey),
        ...(keep ? [heroKey] : []),
      ],
    })),

  dismissOffRosterHeroes: (heroKeys) =>
    set({ dismissedOffRosterHeroes: [...heroKeys] }),

  dismissSquadPick: (squadId, remoteId) =>
    set((state) => ({
      dismissedSquadPicks: {
        ...state.dismissedSquadPicks,
        [squadPickKey(squadId, remoteId)]: true,
      },
    })),

  setMemberReception: (squadId, steamId, mode) =>
    set((state) => ({
      memberReception: {
        ...state.memberReception,
        [memberReceptionKey(squadId, steamId)]: mode,
      },
    })),

  askBeforeReceiving: (squadId, steamIds) =>
    set((state) => {
      const memberReception = { ...state.memberReception };
      for (const steamId of steamIds) {
        const key = memberReceptionKey(squadId, steamId);
        const mode = memberReception[key] ?? state.receptionDefault;
        memberReception[key] = mode === "ignore" ? "ignore" : "ask";
      }
      return { memberReception };
    }),

  saveFriendSkinRecord: (record) =>
    set((state) => ({
      friendSkinRecords: [
        ...state.friendSkinRecords.filter(
          (existing) => !sameRecord(existing, record),
        ),
        record,
      ],
    })),

  dropFriendSkinRecord: (record) =>
    set((state) => ({
      friendSkinRecords: state.friendSkinRecords.filter(
        (existing) => !sameRecord(existing, record),
      ),
    })),

  dismissFriendSkin: (key) =>
    set((state) => ({
      dismissedFriendSkins: { ...state.dismissedFriendSkins, [key]: true },
    })),

  forgetFriendSkinDismissals: (keys) =>
    set((state) => {
      const kept = { ...state.dismissedFriendSkins };
      for (const key of keys) delete kept[key];
      return { dismissedFriendSkins: kept };
    }),

  setMainHeroes: (heroKeys, priorities) =>
    set((state) => {
      const mainHeroes = [...new Set(heroKeys)].slice(0, MAX_MAIN_HEROES);
      return {
        mainHeroes,
        mainPriorities: pruneMainPriorities(
          mainHeroes,
          priorities ?? state.mainPriorities,
        ),
      };
    }),
});
