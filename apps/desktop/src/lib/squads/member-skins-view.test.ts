import { describe, expect, it } from "bun:test";
import {
  type MemberSkinsView,
  memberSkinsView,
  skinsNeedingFileChoice,
} from "./member-skins-view";

const rows: [boolean, boolean, boolean, boolean, MemberSkinsView][] = [
  [true, false, true, true, "ownSharingOff"],
  [true, true, true, true, "loadout"],
  [false, false, true, true, "loadout"],
  [false, true, true, false, "noLoadout"],
  [false, true, false, true, "notSharing"],
];

describe("memberSkinsView", () => {
  it.each(rows)(
    "self %p, sharing switch %p, shares in squad %p, loadout %p: %p",
    (isSelf, shareSkins, sharesSkins, hasLoadout, view) => {
      expect(
        memberSkinsView({ isSelf, shareSkins, sharesSkins, hasLoadout }),
      ).toBe(view);
    },
  );
});

describe("skinsNeedingFileChoice", () => {
  it("lists the shared skins left undownloaded for a file choice until they are in the library", () => {
    expect(
      skinsNeedingFileChoice(
        ["a", "b", "c"],
        new Set(["a", "c", "elsewhere"]),
        new Set(["c"]),
      ),
    ).toEqual(["a"]);
  });
});
