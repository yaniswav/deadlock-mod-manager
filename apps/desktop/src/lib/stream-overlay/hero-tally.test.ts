import { describe, expect, it } from "bun:test";
import { normalizeHero } from "@deadlock-mods/shared";
import { ModCategory } from "@/lib/constants";
import { ModStatus } from "@/types/mods";
import {
  historyTally,
  mergeTallies,
  recordHeroPlayed,
  topHero,
} from "./hero-tally";
import { voteCandidates } from "./vote-candidates";

const DAY = 24 * 60 * 60 * 1000;
const NOW = 1_000 * DAY;

const skin = (remoteId: string) => ({
  remoteId,
  name: remoteId,
  hero: "Haze",
  category: ModCategory.SKINS,
  status: ModStatus.Downloaded,
  detectedHero: null,
  detectedContent: null,
  isNSFW: false,
  usesCriticalPaths: false,
});

describe("hero tally", () => {
  it("counts each finished match and keeps when the last one ended", () => {
    const once = recordHeroPlayed({}, "Haze", NOW - DAY);
    const twice = recordHeroPlayed(once, "Haze", NOW);
    expect(twice).toEqual({ Haze: { count: 2, lastPlayedAt: NOW } });
  });

  it("predicts the most played hero, fading old matches", () => {
    expect(topHero({}, NOW)).toBeNull();
    expect(
      topHero(
        {
          Haze: { count: 10, lastPlayedAt: NOW - 56 * DAY },
          Mina: { count: 2, lastPlayedAt: NOW },
        },
        NOW,
      ),
    ).toBe("Mina");
    expect(
      topHero(
        {
          Haze: { count: 10, lastPlayedAt: NOW - 14 * DAY },
          Mina: { count: 2, lastPlayedAt: NOW },
        },
        NOW,
      ),
    ).toBe("Haze");
  });

  it("reads only the latest 50 API matches, in seconds", () => {
    const matches = [
      ...Array.from({ length: 50 }, (_, i) => ({
        hero_id: 1,
        start_time: 2_000 + i,
      })),
      { hero_id: 2, start_time: 1_000 },
    ];
    const tally = historyTally(matches, (id) => (id === 1 ? "Haze" : "Mina"));
    expect(tally).toEqual({ Haze: { count: 50, lastPlayedAt: 2_049_000 } });
  });

  it("skips matches on a hero it cannot name", () => {
    expect(historyTally([{ hero_id: 99, start_time: 1 }], () => null)).toEqual(
      {},
    );
  });

  it("merges the two tallies without counting shared matches twice", () => {
    expect(
      mergeTallies(
        {
          Haze: { count: 3, lastPlayedAt: 5 },
          Mina: { count: 1, lastPlayedAt: 1 },
        },
        {
          Haze: { count: 2, lastPlayedAt: 9 },
          Violet: { count: 4, lastPlayedAt: 2 },
        },
      ),
    ).toEqual({
      Haze: { count: 3, lastPlayedAt: 9 },
      Mina: { count: 1, lastPlayedAt: 1 },
      Violet: { count: 4, lastPlayedAt: 2 },
    });
  });

  it("names API heroes with the keys skins are grouped under", () => {
    const [key] = voteCandidates([skin("1"), skin("2")], {}).keys();
    const apiHero: string | null = normalizeHero("Haze");
    expect(apiHero).toBe(key);
  });
});
