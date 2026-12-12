import { describe, expect, it } from "bun:test";
import { devSquad, fakeFriends, fakeSteamFriends } from "./dev-friends";

describe("fake friends", () => {
  it("covers every status in the mixed set", () => {
    const friends = fakeFriends("mixed");
    expect(friends.some((friend) => !friend.online)).toBe(true);
    expect(friends.some((friend) => friend.online && !friend.inGame)).toBe(
      true,
    );
    expect(
      friends.map((friend) => friend.activity?.phase).filter(Boolean),
    ).toEqual(expect.arrayContaining(["menu", "hideout", "match"]));
    expect(friends.some((friend) => friend.inGame && !friend.activity)).toBe(
      true,
    );
  });

  it("has two friends playing with you in the party set", () => {
    expect(
      fakeFriends("party").filter((friend) => friend.playingWithMe),
    ).toHaveLength(2);
  });

  it("adds Steam friends who are not on DMM", () => {
    const friends = fakeFriends("mixed");
    const steam = fakeSteamFriends(friends);
    expect(
      steam.some(
        (entry) =>
          !friends.some((friend) => friend.steamId === entry.steamId64),
      ),
    ).toBe(true);
  });
});

describe("devSquad", () => {
  const real = { friends: fakeFriends("party").slice(0, 1), steam: [] };

  it("keeps the real squad without a friends extra", () => {
    expect(devSquad([], real)).toEqual({ ...real, fake: false });
  });

  it("hides the squad as if signed out", () => {
    expect(devSquad(["friends:none"], real)).toBeNull();
  });

  it("swaps in the fake friends and never lets them be sent", () => {
    const squad = devSquad(["friends:mixed"], null);
    expect(squad?.friends).toEqual(fakeFriends("mixed"));
    expect(squad?.fake).toBe(true);
  });

  it("adds fake Steam friends to the real squad", () => {
    const squad = devSquad(["steam:invite"], real);
    expect(squad?.friends).toEqual(real.friends);
    expect(squad?.steam).toEqual(fakeSteamFriends(real.friends));
    expect(squad?.fake).toBe(true);
  });

  it("shows nothing when there is no real squad and no fake one", () => {
    expect(devSquad([], null)).toBeNull();
  });
});
