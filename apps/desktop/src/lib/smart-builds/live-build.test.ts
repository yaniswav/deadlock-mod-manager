import { beforeEach, describe, expect, test } from "bun:test";
import type { LiveScoreboardPlayer } from "@/types/generated/LiveScoreboardPlayer";
import {
  manualMatchKey,
  shouldFreeze,
  topThreats,
  useLiveBuild,
} from "./live-build";

const SIX = [1, 2, 3, 4, 5, 6];

describe("shouldFreeze", () => {
  test("freezes once six enemies are known and the clock runs", () => {
    expect(shouldFreeze(SIX, 1)).toBe(true);
  });

  test("waits while an enemy is still unknown", () => {
    expect(shouldFreeze(SIX.slice(0, 5), 120)).toBe(false);
  });

  test("waits before the clock starts", () => {
    expect(shouldFreeze(SIX, 0)).toBe(false);
    expect(shouldFreeze(SIX, null)).toBe(false);
  });
});

describe("useLiveBuild", () => {
  beforeEach(() => useLiveBuild.getState().sync("reset", null, false));

  test("follows the pick until it freezes", () => {
    const { sync } = useLiveBuild.getState();
    sync("m1", 10, false);
    sync("m1", 11, true);
    sync("m1", 12, true);

    expect(useLiveBuild.getState()).toMatchObject({
      matchId: "m1",
      buildId: 11,
      frozen: true,
    });
  });

  test("a build the player chooses wins and stays", () => {
    const { sync, choose } = useLiveBuild.getState();
    sync("m1", 10, false);
    choose(20);
    sync("m1", 10, false);

    expect(useLiveBuild.getState()).toMatchObject({
      buildId: 20,
      frozen: true,
    });
  });

  test("a new match starts over", () => {
    const { sync, toggleOwned } = useLiveBuild.getState();
    sync("m1", 10, true);
    toggleOwned(5);
    sync("m2", 30, false);

    expect(useLiveBuild.getState()).toMatchObject({
      matchId: "m2",
      buildId: 30,
      frozen: false,
      owned: [],
    });
  });

  test("toggles an owned item on and off", () => {
    const { sync, toggleOwned } = useLiveBuild.getState();
    sync("m1", 10, false);
    toggleOwned(5);
    toggleOwned(6);
    toggleOwned(5);

    expect(useLiveBuild.getState().owned).toEqual([6]);
  });
});

const player = (
  name: string,
  kills: number | null,
  souls: number | null,
): LiveScoreboardPlayer => ({
  name,
  accountId: null,
  heroId: null,
  heroName: name,
  souls,
  level: null,
  kills,
  deaths: 0,
  assists: 0,
  objectiveDamage: null,
  isLocal: false,
  isDead: false,
});

describe("topThreats", () => {
  test("ranks enemies by kills, then souls, and keeps three", () => {
    const threats = topThreats([
      player("a", 1, 9000),
      player("b", 4, 1000),
      player("c", 4, 3000),
      player("d", null, 99000),
      player("e", 2, 500),
    ]);
    expect(threats.map((threat) => threat.name)).toEqual(["c", "b", "e"]);
  });
});

describe("manualMatchKey", () => {
  test("starts over when the hero or the enemies change", () => {
    expect(manualMatchKey(1, [2, 3])).not.toBe(manualMatchKey(1, [2]));
    expect(manualMatchKey(1, [2])).not.toBe(manualMatchKey(4, [2]));
    expect(manualMatchKey(1, [2, 3])).toBe(manualMatchKey(1, [2, 3]));
  });
});
