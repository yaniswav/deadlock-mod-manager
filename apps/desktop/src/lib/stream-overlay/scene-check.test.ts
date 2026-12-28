import { describe, expect, it } from "bun:test";
import { DEFAULT_OVERLAY_SCENES } from "./constants";
import { sceneSwitchingWorks } from "./scene-check";

const names = { ...DEFAULT_OVERLAY_SCENES, match: "In game" };

describe("sceneSwitchingWorks", () => {
  it("fails on a named scene OBS doesn't have, not on an empty one", () => {
    const obs = { scenes: ["In game"], canSwitch: true };
    expect(sceneSwitchingWorks(names, obs)).toBe(true);
    expect(sceneSwitchingWorks({ ...names, queue: "Gone" }, obs)).toBe(false);
  });

  it("fails without the permission, and can't tell without DMM's source", () => {
    const scenes = ["In game"];
    expect(sceneSwitchingWorks(names, { scenes, canSwitch: false })).toBe(
      false,
    );
    expect(sceneSwitchingWorks(names, { scenes, canSwitch: null })).toBeNull();
  });
});
