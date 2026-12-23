import { $, browser, expect } from "@wdio/globals";
import { startApplication } from "../support/application";
import { closeApplication } from "../support/application-exit";
import { step } from "../support/evidence";
import { captureView, navigate } from "../support/ui";

const preview = 'iframe[title="Overlay editor"]';

describe("stream overlay preview", () => {
  it("loads the overlay page served on this computer", async () => {
    const runtime = await startApplication();
    const world = runtime.roots.world;
    await navigate("stream");
    await $("#stream-overlay-enabled").click();
    await $("button=Look").click();
    await $(preview).waitForExist();
    await step("the preview leaves its blank page", async () => {
      // Chromium holds the request for good while a local network prompt waits.
      await browser.waitUntil(
        () =>
          browser.execute(
            (selector: string) =>
              document.querySelector<HTMLIFrameElement>(selector)
                ?.contentDocument === null,
            preview,
          ),
        { timeoutMsg: "The preview never reached the overlay page" },
      );
    });
    await step("the widgets are drawn", async () => {
      await browser.switchFrame($(preview));
      await expect($("#rank")).toBeDisplayed();
      await browser.switchFrame(null);
    });
    await captureView(world, "stream-overlay-preview.png");
    await closeApplication(world, runtime.processId);
  });
});
