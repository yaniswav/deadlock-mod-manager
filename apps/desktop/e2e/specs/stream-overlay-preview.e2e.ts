import { createHash } from "node:crypto";
import { once } from "node:events";
import { createServer } from "node:net";
import { $, browser, expect } from "@wdio/globals";
import { z } from "zod";
import { startApplication } from "../support/application";
import { closeApplication } from "../support/application-exit";
import { step } from "../support/evidence";
import { clickTrayIcon } from "../support/native-window";
import { readPersistedDocument } from "../support/observations";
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

/** Requests an overlay address with the world's token, as another program does. */
const requestOverlay = async (
  world: string,
  path: string,
  headers: Record<string, string> = {},
) => {
  const { state } = z
    .object({ state: z.object({ streamOverlayToken: z.string() }) })
    .parse(await readPersistedDocument(world));
  // Another DMM on this computer may hold the first port.
  const { port } = z
    .object({ port: z.number() })
    .parse(
      await browser.execute(() =>
        window["__TAURI_INTERNALS__"].invoke("get_stream_overlay_status", {}),
      ),
    );
  return fetch(
    `http://127.0.0.1:${port}${path}?t=${state.streamOverlayToken}`,
    { headers },
  );
};

/** What OBS is showing: null once the sample event is over. */
const sampleEvent = async (world: string) => {
  const response = await requestOverlay(world, "/api/state");
  return z.object({ test: z.unknown() }).parse(await response.json()).test;
};

const setCloseToTray = (closeToTray: boolean) =>
  browser.execute(
    (input) => window["__TAURI_INTERNALS__"].invoke("set_tray_behavior", input),
    { minimizeToTray: false, closeToTray },
  );

const pageBecomes = (visibility: DocumentVisibilityState) =>
  browser.waitUntil(() =>
    browser.execute(
      (expected) => document.visibilityState === expected,
      visibility,
    ),
  );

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
    if (process.platform === "win32") {
      // Players stream with DMM in the tray, where Windows pauses its page.
      await step(
        "OBS keeps getting updates while DMM is in the tray",
        async () => {
          await $("button=Setup").click();
          await $("button=Overlay links").click();
          await $("button=Sample match").click();
          await browser.waitUntil(
            async () => (await sampleEvent(world)) !== null,
          );
          await setCloseToTray(true);
          await browser.execute(() =>
            window["__TAURI_INTERNALS__"].invoke("hide_to_tray_on_close", {}),
          );
          await pageBecomes("hidden");
          // A Stream Deck key; no chat is set, so DMM says why no vote opens.
          const key = await requestOverlay(world, "/api/start-vote");
          await expect(key.status).toBe(204);
          const webPage = await requestOverlay(world, "/api/start-vote", {
            "sec-fetch-site": "cross-site",
          });
          await expect(webPage.status).toBe(403);
          await $(
            '//*[@data-sonner-toast and contains(., "Stream Deck: no vote")]',
          ).waitForExist();
          await expect(await sampleEvent(world)).not.toBe(null);
          await browser.waitUntil(
            async () => (await sampleEvent(world)) === null,
            { timeout: 30_000, timeoutMsg: "The sample match never ended" },
          );
          await pageBecomes("hidden");
          await clickTrayIcon(runtime.processId);
          await pageBecomes("visible");
          await setCloseToTray(false);
        },
      );
    }
    await closeApplication(world, runtime.processId);
  });
});
