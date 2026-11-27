import { describe, expect, it } from "bun:test";
import { memberMains } from "./member-mains";

describe("memberMains", () => {
  it.each([
    [undefined, []],
    [null, []],
    [[], []],
    [
      ["haze", "Haze", "Wraith", "Someone New"],
      ["Haze", "Wraith", "Someone New"],
    ],
  ])("turns %p into %p", (mains, names) => {
    expect(memberMains(mains).map(({ hero }) => hero)).toEqual(names);
  });

  it("puts top priority first, then priority, ignoring tiers of heroes that are not mains", () => {
    expect(
      memberMains(["Haze", "Wraith", "Abrams"], {
        Abrams: "high",
        Wraith: "top",
        Dynamo: "top",
      }),
    ).toEqual([
      { hero: "Wraith", tier: "top" },
      { hero: "Abrams", tier: "high" },
      { hero: "Haze", tier: "default" },
    ]);
  });
});
