import { createHash } from "node:crypto";
import { once } from "node:events";
import { createServer } from "node:net";
import { $, browser, expect } from "@wdio/globals";
import { startApplication } from "../support/application";
import { closeApplication } from "../support/application-exit";
import { step } from "../support/evidence";
import { captureView, navigate } from "../support/ui";

const preview = 'iframe[title="Overlay editor"]';

/** Accepts one WebSocket handshake, as OBS and the chat apps do on this computer. */
const startWebSocketServer = async () => {
  const server = createServer((socket) => {
    socket.on("error", () => {});
    socket.once("data", (request) => {
      const key = /sec-websocket-key: (.*)\r/i.exec(String(request))?.[1] ?? "";
      const accept = createHash("sha1")
        .update(`${key}258EAFA5-E914-47DA-95CA-C5AB0DC85B11`)
        .digest("base64");
      socket.write(
        `HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Accept: ${accept}\r\n\r\n`,
      );
    });
  });
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  const address = server.address();
  if (address === null || typeof address === "string") {
    throw new Error("The WebSocket server has no port");
  }
  return { port: address.port, close: () => server.close() };
};

describe("stream overlay preview", () => {
  it("loads the overlay page served on this computer", async () => {
    const runtime = await startApplication();
    const world = runtime.roots.world;
    // First, since a socket stays held once another request raised the prompt.
    await step("a WebSocket on this computer opens", async () => {
      const server = await startWebSocketServer();
      const outcome = await browser.executeAsync(
        (port: number, done: (outcome: string) => void) => {
          const socket = new WebSocket(`ws://127.0.0.1:${port}/`);
          const settle = (result: string) => {
            socket.close();
            done(result);
          };
          socket.addEventListener("open", () => settle("open"));
          socket.addEventListener("error", () => settle("error"));
          setTimeout(() => settle("held"), 5000);
        },
        server.port,
      );
      server.close();
      await expect(outcome).toBe("open");
    });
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
