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
    expect(memberMains(mains)).toEqual(names);
  });
});
