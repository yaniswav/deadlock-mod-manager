// Someone who signed in to DMM elsewhere opens Squads for the first time: the
// intro has nothing left to sign in to, so it must offer the next step itself.
import { $, expect } from "@wdio/globals";
import { startApplication } from "../support/application";
import { closeApplication } from "../support/application-exit";
import { step } from "../support/evidence";
import { captureView, navigate } from "../support/ui";

const intro = () => $("h2=Wear your squad's skins. Share yours.");

describe("the Squads intro", () => {
  it("lets a signed-in user start Squads with their DMM account", async () => {
    const runtime = await startApplication();
    const world = runtime.roots.world;
    await navigate("squads");
    await expect(intro()).toBeDisplayed();
    await captureView(world, "squads-intro-signed-in.png");

    await step("use the DMM account", async () => {
      await $("button=Use my DMM account for Squads").click();
      await intro().waitForExist({ reverse: true });
    });
    await captureView(world, "squads-after-intro.png");
    await closeApplication(world, runtime.processId);
  });
});
