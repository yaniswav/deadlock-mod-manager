import type { Squad } from "@deadlock-mods/shared";
import { formatDistance } from "date-fns";
import { memberStatus } from "./presence";
import type { SquadActivityEvent } from "./squad-activity";

export type SquadStatusState =
  | "notSignedIn"
  | "idle"
  | "syncing"
  | "error"
  | "active";

export type SquadStatusLine = {
  key: string;
  params: Record<string, string | number>;
};

export type SquadStatusView = {
  state: SquadStatusState;
  icon: "users" | "warning";
  tone: "muted" | "ok" | "busy" | "warning" | "accent";
  lines: SquadStatusLine[];
  lastEvent: SquadStatusLine | null;
};

export type SquadStatusInput = {
  serverUrl: string;
  /** Null while the sign-in status is still being read. */
  signedIn: boolean | null;
  selfSteamId: string | null;
  displayName: string | null;
  /** The squads query failed, so the server is out of reach. */
  failed: boolean;
  syncing: boolean;
  squads: readonly Squad[] | undefined;
  lastSyncAt: number | null;
  friendSkinsOn: number;
  lastEvent: SquadActivityEvent | null;
  now: number;
};

const PRESENTATION = {
  notSignedIn: { icon: "users", tone: "muted" },
  idle: { icon: "users", tone: "ok" },
  syncing: { icon: "users", tone: "busy" },
  error: { icon: "warning", tone: "warning" },
  active: { icon: "users", tone: "accent" },
} as const satisfies Record<
  SquadStatusState,
  Pick<SquadStatusView, "icon" | "tone">
>;

export const squadStatusState = ({
  signedIn,
  failed,
  syncing,
  friendSkinsOn,
}: Pick<
  SquadStatusInput,
  "signedIn" | "failed" | "syncing" | "friendSkinsOn"
>): SquadStatusState => {
  if (signedIn === null) return "syncing";
  if (!signedIn) return "notSignedIn";
  if (failed) return "error";
  if (syncing) return "syncing";
  return friendSkinsOn > 0 ? "active" : "idle";
};

type SquadHeadcount = {
  squads: number;
  onlineFriends: number;
  playingFriends: number;
};

/** The user's squads, and the other members seen lately in any of them, each counted once. */
export const squadHeadcount = (
  squads: readonly Squad[],
  selfSteamId: string | null,
  now: number,
): SquadHeadcount => {
  const online = new Set<string>();
  const playing = new Set<string>();
  for (const squad of squads) {
    for (const member of squad.members) {
      if (member.steamId === selfSteamId) continue;
      const status = memberStatus(member.lastSeenAt, member.inGame, now);
      if (status === "online" || status === "playing") {
        online.add(member.steamId);
      }
      if (status === "playing") playing.add(member.steamId);
    }
  }
  return {
    squads: squads.length,
    onlineFriends: online.size,
    playingFriends: playing.size,
  };
};

const serverHost = (serverUrl: string): string =>
  URL.canParse(serverUrl) ? new URL(serverUrl).host : serverUrl;

const eventLine = (
  event: SquadActivityEvent,
  now: number,
): SquadStatusLine => ({
  key:
    event.kind === "skipped" && event.reason
      ? `squadStatus.events.skipped.${event.reason}`
      : `squadStatus.events.${event.kind}`,
  params: {
    name: event.memberName ?? "",
    hero: event.heroKey,
    time: formatDistance(event.at, now, { addSuffix: true }),
  },
});

export const squadStatusView = (input: SquadStatusInput): SquadStatusView => {
  const { serverUrl, displayName, squads, lastSyncAt, now } = input;
  const state = squadStatusState(input);
  const lines: SquadStatusLine[] = [
    { key: "squadStatus.server", params: { host: serverHost(serverUrl) } },
  ];

  const signedIn = input.signedIn === true;
  if (state === "notSignedIn") {
    lines.push({ key: "squadStatus.notSignedIn", params: {} });
  } else if (state === "error") {
    lines.push({ key: "squadStatus.unreachable", params: {} });
  } else if (signedIn) {
    lines.push(
      displayName
        ? { key: "squadStatus.signedInAs", params: { name: displayName } }
        : { key: "squadStatus.signedIn", params: {} },
    );
  }

  if (signedIn && squads) {
    const headcount = squadHeadcount(squads, input.selfSteamId, now);
    lines.push(
      { key: "squadStatus.squads", params: { count: headcount.squads } },
      headcount.playingFriends > 0
        ? {
            key: "squadStatus.onlineFriendsPlaying",
            params: {
              count: headcount.onlineFriends,
              playing: headcount.playingFriends,
            },
          }
        : {
            key: "squadStatus.onlineFriends",
            params: { count: headcount.onlineFriends },
          },
    );
  }

  if (signedIn) {
    lines.push(
      lastSyncAt === null
        ? { key: "squadStatus.neverSynced", params: {} }
        : {
            key: "squadStatus.lastSync",
            params: {
              time: formatDistance(lastSyncAt, now, { addSuffix: true }),
            },
          },
      input.friendSkinsOn > 0
        ? {
            key: "squadStatus.friendSkinsOn",
            params: { count: input.friendSkinsOn },
          }
        : { key: "squadStatus.noFriendSkins", params: {} },
    );
  }

  return {
    state,
    ...PRESENTATION[state],
    lines,
    lastEvent: input.lastEvent ? eventLine(input.lastEvent, now) : null,
  };
};
