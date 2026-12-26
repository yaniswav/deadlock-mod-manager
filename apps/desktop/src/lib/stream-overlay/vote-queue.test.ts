import { describe, expect, it } from "bun:test";
import type { VoteSkinContext } from "./auto-vote";
import {
  advanceVoteQueue,
  buildVoteQueue,
  QUEUE_PAUSE_MS,
  queueStep,
  startVoteQueue,
  type VoteQueue,
  voteQueueHeroes,
} from "./vote-queue";

const skins = (...ids: string[]) => ids.map((remoteId) => ({ remoteId }));

const context = (
  overrides: Partial<VoteSkinContext> = {},
): VoteSkinContext => ({
  candidates: new Map([
    ["Haze", skins("1", "2", "3")],
    ["Mina", skins("4", "5")],
    ["Abrams", skins("6")],
    ["Seven", skins("7", "8")],
  ]),
  unticked: {},
  unreviewed: new Set(),
  alsoWorn: () => [],
  current: () => null,
  options: 2,
  pick: (count, ids) => ids.slice(0, count),
  ...overrides,
});

const queue = (heroes: string[]): VoteQueue =>
  startVoteQueue(buildVoteQueue(heroes, context()), true);

const opened = (from: VoteQueue, voteId: string) => {
  const next = advanceVoteQueue(from, { kind: "opened", voteId });
  if (!next) throw new Error("queue ended");
  return next;
};

describe("buildVoteQueue", () => {
  it("keeps the heroes' order and skips those without enough skins", () => {
    expect(buildVoteQueue(["Mina", "Abrams", "Haze"], context())).toEqual([
      { heroKey: "Mina", remoteIds: ["4", "5"], champion: false },
      { heroKey: "Haze", remoteIds: ["1", "2"], champion: false },
    ]);
  });

  it("leads with the hero's current skin, as a single vote does", () => {
    expect(buildVoteQueue(["Haze"], context({ current: () => "3" }))).toEqual([
      { heroKey: "Haze", remoteIds: ["3", "1"], champion: true },
    ]);
  });

  it("is empty when no hero has enough skins", () => {
    expect(buildVoteQueue(["Abrams", "Paige"], context())).toEqual([]);
  });
});

describe("voteQueueHeroes", () => {
  it("starts with the hero just played, then keeps the list's order", () => {
    expect(
      voteQueueHeroes({ list: ["Haze", "Mina", "Seven"], predicted: "Seven" }),
    ).toEqual(["Seven", "Haze", "Mina"]);
  });

  it("keeps the list's order when the hero just played is not in it", () => {
    expect(
      voteQueueHeroes({ list: ["Haze", "Mina", "Seven"], predicted: "Paige" }),
    ).toEqual(["Haze", "Mina", "Seven"]);
  });

  it("runs no queue without a list, whatever the hidden hero mode", () => {
    expect(voteQueueHeroes({ list: [], predicted: "Mina" })).toEqual([]);
  });
});

describe("advanceVoteQueue", () => {
  it("pauses after a close, then moves to the next hero", () => {
    const first = opened(queue(["Haze", "Mina", "Seven"]), "v1");
    const paused = advanceVoteQueue(first, {
      kind: "voteClosed",
      voteId: "v1",
      at: 1000,
    });
    expect(paused).toMatchObject({
      index: 1,
      voteId: null,
      nextAt: 1000 + QUEUE_PAUSE_MS,
    });
    expect(paused && opened(paused, "v2")).toMatchObject({
      index: 1,
      voteId: "v2",
      nextAt: null,
    });
  });

  it("ends once the last hero's vote closes", () => {
    const last = opened(queue(["Haze"]), "v1");
    expect(
      advanceVoteQueue(last, { kind: "voteClosed", voteId: "v1", at: 0 }),
    ).toBeNull();
  });

  it("ignores another vote's close", () => {
    const first = opened(queue(["Haze", "Mina"]), "v1");
    expect(
      advanceVoteQueue(first, { kind: "voteClosed", voteId: "other", at: 0 }),
    ).toBe(first);
  });

  it("drops every hero left on cancel", () => {
    const first = opened(queue(["Haze", "Mina"]), "v1");
    expect(advanceVoteQueue(first, { kind: "cancel" })).toBeNull();
  });

  it("lets the open vote finish but drops the rest when the streamer leaves the hideout or nobody listens", () => {
    for (const kind of ["leftHideout", "nobodyListening"] as const) {
      const first = opened(queue(["Haze", "Mina", "Seven"]), "v1");
      const stopping = advanceVoteQueue(first, { kind });
      expect(stopping).toMatchObject({ voteId: "v1", index: 0 });
      expect(stopping?.votes.map((vote) => vote.heroKey)).toEqual(["Haze"]);
      expect(
        stopping &&
          advanceVoteQueue(stopping, {
            kind: "voteClosed",
            voteId: "v1",
            at: 0,
          }),
      ).toBeNull();
    }
  });

  it("ends at once when it happens during the pause", () => {
    const paused = advanceVoteQueue(opened(queue(["Haze", "Mina"]), "v1"), {
      kind: "voteClosed",
      voteId: "v1",
      at: 0,
    });
    expect(
      paused && advanceVoteQueue(paused, { kind: "leftHideout" }),
    ).toBeNull();
  });
});

describe("queueStep", () => {
  it("numbers the open vote from 1 and names the next hero", () => {
    const first = opened(queue(["Haze", "Mina", "Seven"]), "v1");
    expect(queueStep(first, "v1")).toEqual({
      index: 1,
      total: 3,
      next: "Mina",
    });
    expect(queueStep(first, "other")).toBeNull();
    expect(queueStep(null, "v1")).toBeNull();
  });

  it("names no next hero on the last vote", () => {
    const paused = advanceVoteQueue(
      opened(queue(["Haze", "Mina", "Seven"]), "v1"),
      { kind: "voteClosed", voteId: "v1", at: 0 },
    );
    const stopping =
      paused && advanceVoteQueue(opened(paused, "v2"), { kind: "leftHideout" });
    expect(queueStep(stopping, "v2")).toEqual({
      index: 2,
      total: 2,
      next: null,
    });
  });

  it("gives a queue of one vote no step, like a single vote", () => {
    expect(queueStep(opened(queue(["Haze"]), "v1"), "v1")).toBeNull();
    const cut = advanceVoteQueue(opened(queue(["Haze", "Mina"]), "v1"), {
      kind: "leftHideout",
    });
    expect(queueStep(cut, "v1")).toBeNull();
  });
});
