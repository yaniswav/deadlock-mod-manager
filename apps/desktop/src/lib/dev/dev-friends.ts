import type { Friend } from "@deadlock-mods/shared";
import type { DevExtra } from "@/lib/dev/dev-extras";
import type { SteamFriendDto } from "@/types/generated/SteamFriendDto";

/** Made-up friends for the dev scenario bar; never a real account. */
type FakeSet = "mixed" | "party";

const SINCE = "2026-01-01T00:00:00.000Z";
const idOf = (n: number) => `765611900000000${String(n).padStart(2, "0")}`;

const friend = (
  n: number,
  name: string,
  values: Partial<Friend> = {},
): Friend => ({
  steamId: idOf(n),
  name,
  avatarUrl: null,
  online: true,
  inGame: false,
  activity: null,
  playingWithMe: false,
  since: SINCE,
  ...values,
});

export const fakeFriends = (set: FakeSet): Friend[] =>
  set === "party"
    ? [
        friend(1, "Test Ally A", {
          inGame: true,
          activity: { phase: "hideout" },
          playingWithMe: true,
        }),
        friend(2, "Test Ally B", {
          inGame: true,
          activity: { phase: "hideout" },
          playingWithMe: true,
        }),
        friend(3, "Test Ally C", { online: false }),
      ]
    : [
        friend(1, "Test Ally A", { online: false }),
        friend(2, "Test Ally B"),
        friend(3, "Test Ally C", { inGame: true, activity: { phase: "menu" } }),
        friend(4, "Test Ally D", {
          inGame: true,
          activity: { phase: "hideout" },
        }),
        friend(5, "Test Ally E", {
          inGame: true,
          activity: { phase: "match", heroKey: "hero_haze" },
        }),
        // Shares being in game but not what they are doing.
        friend(6, "Test Ally F", { inGame: true }),
      ];

/** Steam's cache holds DMM friends too, plus people not on DMM yet. */
export const fakeSteamFriends = (
  friends: readonly Friend[],
): SteamFriendDto[] => [
  ...friends
    .slice(0, 2)
    .map((entry) => ({ steamId64: entry.steamId, name: entry.name })),
  ...[1, 2, 3].map((n) => ({
    steamId64: idOf(50 + n),
    name: `Test Steam Pal ${n}`,
  })),
];

interface Squad {
  friends: Friend[];
  steam: SteamFriendDto[];
}

/**
 * The squad block's data after the dev extras: `null` shows nothing, and
 * `fake` marks data that must never reach the DMM server.
 */
export const devSquad = (
  extras: readonly DevExtra[],
  real: Squad | null,
): (Squad & { fake: boolean }) | null => {
  if (extras.includes("friends:none")) return null;
  const set = extras.includes("friends:party")
    ? "party"
    : extras.includes("friends:mixed")
      ? "mixed"
      : null;
  const friends = set ? fakeFriends(set) : real?.friends;
  if (!friends) return null;
  const fakeSteam = extras.includes("steam:invite");
  return {
    friends,
    steam: fakeSteam
      ? fakeSteamFriends(friends)
      : set
        ? []
        : (real?.steam ?? []),
    fake: set !== null || fakeSteam,
  };
};
