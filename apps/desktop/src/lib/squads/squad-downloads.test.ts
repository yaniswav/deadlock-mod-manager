import { describe, expect, it } from "bun:test";
import { ModStatus } from "@/types/mods";
import { createProfileId } from "@/types/profiles";
import { dismissedKey } from "./reconcile";
import type { SquadMemberState } from "./reconcile.types";
import {
  mayQueueSquadDownload,
  offeredSkins,
  unusedSquadDownloads,
} from "./squad-downloads";

const friend = (
  memberId: string,
  mode: SquadMemberState["mode"],
  heroes: Record<string, string>,
): SquadMemberState => ({
  memberId,
  mode,
  online: false,
  published: {
    revision: 1,
    loadout: {
      version: "1",
      heroes: Object.entries(heroes).map(([heroKey, remoteId]) => ({
        heroKey,
        mods: [{ remoteId, submissionType: "mod" }],
      })),
    },
  },
});

describe("squad downloads", () => {
  it("lists the skins friends still offer, leaving out ignored friends and dismissed picks", () => {
    const offered = offeredSkins(
      [
        friend("alice", "ask", { haze: "h1", vindicta: "v1" }),
        friend("bob", "ignore", { seven: "s1" }),
      ],
      new Set([dismissedKey("alice", "vindicta", "v1")]),
    );
    expect([...offered]).toEqual(["h1"]);
  });

  it("removes only unanswered squad downloads that no friend offers and nothing keeps", () => {
    const library = [
      {
        remoteId: "offered",
        status: ModStatus.Downloaded,
        downloadedForSquad: true,
      },
      {
        remoteId: "withdrawn",
        status: ModStatus.Downloaded,
        downloadedForSquad: true,
      },
      {
        remoteId: "accepted",
        status: ModStatus.Downloaded,
        downloadedForSquad: true,
      },
      {
        remoteId: "installed",
        status: ModStatus.Installed,
        downloadedForSquad: true,
      },
      {
        remoteId: "downloading",
        status: ModStatus.Downloading,
        downloadedForSquad: true,
      },
      { remoteId: "own", status: ModStatus.Downloaded },
    ];
    expect(
      unusedSquadDownloads(
        library,
        new Set(["offered"]),
        new Set(["accepted"]),
      ),
    ).toEqual(["withdrawn"]);
  });

  it("queues a download only into the profile it was planned for, outside a launch", () => {
    const planned = createProfileId("a");
    const state = {
      activeProfileId: planned,
      isSwitching: false,
      bisectSession: null,
    };
    expect(mayQueueSquadDownload(state, planned, false)).toBe(true);
    expect(
      mayQueueSquadDownload(
        { ...state, activeProfileId: createProfileId("b") },
        planned,
        false,
      ),
    ).toBe(false);
    expect(
      mayQueueSquadDownload({ ...state, isSwitching: true }, planned, false),
    ).toBe(false);
    expect(mayQueueSquadDownload(state, planned, true)).toBe(false);
  });
});
