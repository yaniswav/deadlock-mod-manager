import { describe, expect, it } from "bun:test";
import {
  groupHeroVotes,
  heroVoteId,
  heroVoteOf,
  openGroupVote,
  pendingHeroVotes,
  withHeroResult,
} from "./vote-group";
import { openVote } from "./vote";

const haze = { heroKey: "Haze", remoteIds: ["1", "2"], champion: true };
const mina = { heroKey: "Mina", remoteIds: ["3", "4", "5"], champion: false };
const geist = { heroKey: "Lady Geist", remoteIds: ["6", "7"], champion: false };
const group = openGroupVote({
  id: "v",
  lead: haze,
  heroes: [haze, mina],
  durationS: 30,
  now: 1_000,
});

describe("groupHeroVotes", () => {
  it("splits a long list into votes of three, in order, the last alone if one is left", () => {
    const [a, b, c, d, e, f, g] = [..."ABCDEFG"].map((heroKey) => ({
      heroKey,
      remoteIds: ["1", "2"],
      champion: true,
    }));
    expect(groupHeroVotes([a, b, c, d, e, f, g])).toEqual([
      { ...a, group: [a, b, c] },
      { ...d, group: [d, e, f] },
      g,
    ]);
  });

  it("drops a hero chat could not name apart from a command or another hero", () => {
    const votes = [
      haze,
      { ...mina, heroKey: "Skin" },
      { ...mina, heroKey: "Suggest" },
      { ...mina, heroKey: "!!" },
      { ...mina, heroKey: "HAZE" },
      geist,
    ];
    expect(groupHeroVotes(votes)).toEqual([{ ...haze, group: [haze, geist] }]);
  });
});

describe("openGroupVote", () => {
  it("leads with the first hero", () => {
    expect(group.heroKey).toBe("Haze");
  });
});

describe("heroVoteOf", () => {
  it("reads one hero of a group as its own vote under its id", () => {
    expect(heroVoteOf(group, heroVoteId("v", "Mina"))).toEqual({
      id: "v:Mina",
      heroKey: "Mina",
      remoteIds: ["3", "4", "5"],
      champion: false,
      endsAt: 31_000,
    });
  });

  it("finds nothing for a hero already done or not in the group", () => {
    const done = withHeroResult(group, "v:Haze");
    expect(done && heroVoteOf(done, "v:Haze")).toBeNull();
    expect(heroVoteOf(group, "v:Abrams")).toBeNull();
    expect(heroVoteOf(group, "v")).toBeNull();
  });

  it("keeps a restored vote's longer wait", () => {
    expect(heroVoteOf({ ...group, restored: true }, "v:Haze")?.restored).toBe(
      true,
    );
  });

  it("reads a single vote as itself", () => {
    const single = openVote({
      id: "s",
      heroKey: "Haze",
      remoteIds: ["1", "2"],
      durationS: 30,
      now: 0,
    });
    expect(heroVoteOf(single, "s")).toBe(single);
    expect(heroVoteOf(single, "s:Haze")).toBeNull();
  });
});

describe("withHeroResult", () => {
  it("closes the vote once every hero has a result", () => {
    const first = withHeroResult(group, "v:Mina");
    expect(first?.group?.done).toEqual(["Mina"]);
    expect(first && withHeroResult(first, "v:Haze")).toBeNull();
  });

  it("closes a single vote at its result", () => {
    expect(
      withHeroResult(
        openVote({
          id: "s",
          heroKey: "Haze",
          remoteIds: [],
          durationS: 1,
          now: 0,
        }),
        "s",
      ),
    ).toBeNull();
  });
});

describe("pendingHeroVotes", () => {
  it("lists the heroes still waiting", () => {
    const first = withHeroResult(group, "v:Haze");
    expect(first && pendingHeroVotes(first).map((vote) => vote.id)).toEqual([
      "v:Mina",
    ]);
  });
});
