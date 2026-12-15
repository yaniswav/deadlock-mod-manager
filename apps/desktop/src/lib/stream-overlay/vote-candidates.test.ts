import { describe, expect, it } from "bun:test";
import { ModCategory } from "@/lib/constants";
import { ModStatus } from "@/types/mods";
import { voteCandidates } from "./vote-candidates";

const skin = (remoteId: string, hero: string, extra = {}) => ({
  remoteId,
  name: `Skin ${remoteId}`,
  hero,
  category: ModCategory.SKINS,
  status: ModStatus.Downloaded,
  detectedHero: null,
  detectedContent: null,
  isNSFW: false,
  usesCriticalPaths: false,
  ...extra,
});

describe("voteCandidates", () => {
  it("offers only safe skins, for heroes with enough of them", () => {
    const candidates = voteCandidates([
      skin("1", "Haze"),
      skin("2", "Haze"),
      skin("3", "Haze", { isNSFW: true }),
      skin("4", "Haze", { usesCriticalPaths: true }),
      skin("5", "Wraith"),
      skin("6", "Wraith", { isNSFW: true }),
    ]);
    expect([...candidates.keys()]).toEqual(["Haze"]);
    expect(candidates.get("Haze")?.map((mod) => mod.remoteId)).toEqual([
      "1",
      "2",
    ]);
  });
});
