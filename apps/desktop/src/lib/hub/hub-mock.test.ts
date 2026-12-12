import { describe, expect, it } from "bun:test";
import { hubView, offersManualCompanion } from "./hub-view";
import { hubMock } from "./hub-mock";

const heroIdOf = () => 1;
const viewOf = (scenario: Parameters<typeof hubMock>[0]) => {
  const { gameRunning, phase, live } = hubMock(scenario, heroIdOf);
  return { view: hubView(gameRunning, phase, live), live };
};

describe("hubMock", () => {
  it("shows the launch view while the game is closed", () => {
    expect(viewOf("closed").view).toEqual({ kind: "ready" });
  });

  it("shows the match with its board", () => {
    const { view, live } = viewOf("inMatch");
    expect(view).toEqual({ kind: "match" });
    expect(live.board).not.toBeNull();
  });

  it("shows a match without the HUD mod, with the manual cards on offer", () => {
    const { view, live } = viewOf("noHudMod");
    expect(view).toEqual({ kind: "match" });
    expect(offersManualCompanion(view, live)).toBe(true);
  });

  it("has the local player dead in the death scenario", () => {
    const local = viewOf("dead").live.board?.friendly.find(
      (player) => player.isLocal,
    );
    expect(local?.isDead).toBe(true);
  });

  it("goes back between matches once the match is over", () => {
    expect(viewOf("afterMatch").view.kind).toBe("between");
  });
});
