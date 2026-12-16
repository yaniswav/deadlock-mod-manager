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
    const candidates = voteCandidates(
      [
        skin("1", "Haze"),
        skin("2", "Haze"),
        skin("3", "Haze", { isNSFW: true }),
        skin("4", "Haze", { usesCriticalPaths: true }),
        skin("5", "Wraith"),
        skin("6", "Wraith", { isNSFW: true }),
      ],
      {},
    );
    expect([...candidates.keys()]).toEqual(["Haze"]);
    expect(candidates.get("Haze")?.map((mod) => mod.remoteId)).toEqual([
      "1",
      "2",
    ]);
  });
  it("leaves out a skin whose VPKs wait for a file choice", () => {
    const twoVpks = {
      has_multiple_files: true,
      total_files: 2,
      files: ["pak62_dir.vpk", "pak63_dir.vpk"].map((name) => ({
        name,
        path: `trace.rar/${name}`,
        size: 1,
        is_selected: true,
        archive_name: "trace.rar",
      })),
    };
    const candidates = voteCandidates(
      [
        skin("1", "Haze"),
        skin("2", "Haze"),
        skin("3", "Haze", { installedFileTree: twoVpks }),
        // Installed once, so the earlier pick stands.
        skin("4", "Haze", {
          installedFileTree: twoVpks,
          installedVpks: ["pak62_dir.vpk"],
        }),
      ],
      {},
    );
    expect(candidates.get("Haze")?.map((mod) => mod.remoteId)).toEqual([
      "1",
      "2",
      "4",
    ]);

    // The streamer picked the files once.
    const chosen = voteCandidates(
      [skin("1", "Haze"), skin("3", "Haze", { installedFileTree: twoVpks })],
      { "3": twoVpks },
    );
    expect(chosen.get("Haze")?.map((mod) => mod.remoteId)).toEqual(["1", "3"]);
  });
});
