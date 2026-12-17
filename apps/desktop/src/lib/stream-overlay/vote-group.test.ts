import { describe, expect, it } from "bun:test";
import { MAX_GROUP_HEROES } from "./constants";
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
  it("keeps at most the cap, in order", () => {
    const many = ["A", "B", "C", "D", "E"].map((heroKey) => ({
      heroKey,
      remoteIds: ["1", "2"],
      champion: true,
    }));
    expect(groupHeroVotes(many).map((vote) => vote.heroKey)).toEqual(
      ["A", "B", "C", "D", "E"].slice(0, MAX_GROUP_HEROES),
    );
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
    expect(groupHeroVotes(votes).map((vote) => vote.heroKey)).toEqual([
      "Haze",
      "Lady Geist",
    ]);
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
