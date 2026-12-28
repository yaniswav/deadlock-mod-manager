import { describe, expect, it } from "bun:test";
import { planRemoteVote } from "./remote-vote";

type RemoteVoteInput = Parameters<typeof planRemoteVote>[0];

const skins = (...ids: string[]) => ids.map((remoteId) => ({ remoteId }));

const input = (changes: Partial<RemoteVoteInput> = {}): RemoteVoteInput => ({
  ready: true,
  busy: false,
  format: "single",
  heroMode: "predicted",
  list: ["Mina", "Haze", "Bebop"],
  liveHero: null,
  predicted: "Haze",
  lastVoted: null,
  skins: {
    candidates: new Map([
      ["Haze", skins("h1", "h2")],
      ["Mina", skins("m1", "m2")],
    ]),
    unticked: {},
    unreviewed: new Set(),
    current: () => null,
    alsoWorn: () => [],
    options: 3,
    pick: (count, ids) => ids.slice(0, count),
  },
  ...changes,
});

const heroesOf = (changes: Partial<RemoteVoteInput>) => {
  const plan = planRemoteVote(input(changes));
  return plan.kind === "start"
    ? plan.votes.map((vote) => vote.heroKey)
    : plan.kind;
};

describe("planRemoteVote", () => {
  it("votes on the hero automatic votes would take", () => {
    expect(heroesOf({})).toEqual(["Haze"]);
    expect(heroesOf({ heroMode: "list" })).toEqual(["Mina"]);
    expect(heroesOf({ heroMode: "list", lastVoted: "Mina" })).toEqual(["Haze"]);
    expect(heroesOf({ heroMode: "list", liveHero: "Haze" })).toEqual(["Haze"]);
  });

  it("takes the whole list, votable heroes only, in the list formats", () => {
    expect(heroesOf({ format: "queue" })).toEqual(["Haze", "Mina"]);
    expect(heroesOf({ format: "all", predicted: null })).toEqual([
      "Mina",
      "Haze",
    ]);
  });

  it("ignores a press while a vote runs, even when nothing is ready", () => {
    expect(planRemoteVote(input({ busy: true, ready: false }))).toEqual({
      kind: "busy",
    });
  });

  it("says what blocks the vote", () => {
    expect(planRemoteVote(input({ ready: false }))).toEqual({
      kind: "blocked",
      reason: "notReady",
    });
    expect(planRemoteVote(input({ predicted: null }))).toEqual({
      kind: "blocked",
      reason: "noHero",
    });
    expect(planRemoteVote(input({ predicted: "Bebop" }))).toEqual({
      kind: "blocked",
      reason: "tooFewSkins",
    });
  });
});
