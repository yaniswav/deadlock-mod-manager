import { describe, expect, it } from "bun:test";
import type { LoadoutMod } from "@deadlock-mods/shared";
import {
  awaitsFileChoice,
  skinsNeedingFileChoice,
  withTriedSelection,
} from "./file-choice";

const shared = (remoteId: string, selectedFiles?: string[]): LoadoutMod => ({
  remoteId,
  submissionType: "mod",
  selectedFiles,
});

describe("file choices", () => {
  it("waits on a choice only for selections already tried, in any order", () => {
    const tried = withTriedSelection(undefined, "Multi", ["b.zip", "a.zip"]);

    expect(awaitsFileChoice(tried, ["a.zip", "b.zip"])).toBe(true);
    expect(awaitsFileChoice(tried, undefined)).toBe(false);
    expect(awaitsFileChoice(undefined, undefined)).toBe(false);
  });

  it("lists a friend's skins still waiting on a file choice until they are in the library", () => {
    const choices = new Map([
      ["a", withTriedSelection(undefined, "A", undefined)],
      ["b", withTriedSelection(undefined, "B", undefined)],
      ["c", withTriedSelection(undefined, "C", undefined)],
    ]);

    expect(
      skinsNeedingFileChoice(
        [
          shared("a"),
          shared("b", ["now-chosen.zip"]),
          shared("c"),
          shared("d"),
        ],
        choices,
        new Set(["c"]),
      ),
    ).toEqual(["a"]);
  });
});
