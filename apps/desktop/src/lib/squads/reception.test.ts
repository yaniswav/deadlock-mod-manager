import { describe, expect, it, mock } from "bun:test";
import { setImmediate } from "node:timers/promises";
import type { SyncServerState } from "@/lib/store/slices/sync-server";

const storeState: Pick<SyncServerState, "syncServerUrl"> = {
  syncServerUrl: "https://sync.example.com",
};

mock.module("@/lib/store", () => ({
  usePersistedStore: { getState: () => storeState },
}));
mock.module("@deadlock-mods/ui/components/sonner", () => ({
  toast: Object.assign(() => undefined, { dismiss: () => undefined }),
}));
mock.module("@/lib/i18n", () => ({ default: { t: (key: string) => key } }));
mock.module("@/lib/logger", () => {
  const log = {
    withMetadata: () => log,
    withError: () => log,
    warn: () => undefined,
    info: () => undefined,
  };
  return { createLogger: () => log, default: log };
});

const {
  changingFiles,
  launchReceptionBudget,
  requestReception,
  setReceptionCycle,
} = await import("./reception");

const notCancelled = new AbortController().signal;

describe("squad reception queue", () => {
  it("never runs two cycles at once and folds requests into the one waiting", async () => {
    const events: string[] = [];
    const first = Promise.withResolvers<void>();
    setReceptionCycle(async (trigger) => {
      events.push(`start ${trigger}`);
      if (trigger === "startup") await first.promise;
      events.push(`end ${trigger}`);
    });

    const startup = requestReception("startup");
    expect(requestReception("signIn")).toBe(startup);
    await setImmediate();
    const poll = requestReception("poll");
    expect(requestReception("change")).toBe(poll);
    first.resolve();
    await Promise.all([startup, poll]);

    expect(events).toEqual([
      "start startup",
      "end startup",
      "start poll",
      "end poll",
    ]);
  });

  it("keeps the queue going after a cycle throws", async () => {
    const ran: string[] = [];
    setReceptionCycle(async (trigger) => {
      ran.push(trigger);
      if (trigger === "poll") throw new Error("server down");
    });

    await requestReception("poll");
    await requestReception("gameClosed");

    expect(ran).toEqual(["poll", "gameClosed"]);
  });

  it("lets the launch wait for a swap in flight but not for a cycle still fetching", async () => {
    const fetching = Promise.withResolvers<void>();
    const swapping = Promise.withResolvers<void>();
    setReceptionCycle(() => fetching.promise);
    const background = requestReception("poll");

    await launchReceptionBudget(notCancelled, 60_000).settle();

    let swapped = false;
    void changingFiles(async () => {
      await swapping.promise;
      swapped = true;
    });
    const settled = launchReceptionBudget(notCancelled, 60_000).settle();
    swapping.resolve();
    await settled;
    expect(swapped).toBe(true);
    fetching.resolve();
    await background;
  });

  it("stops waiting at the launch deadline and tells the cycle to start no new swap", async () => {
    let deadline: AbortSignal | undefined;
    setReceptionCycle(async (_, signal) => {
      deadline = signal;
      await new Promise((resolve) =>
        signal?.addEventListener("abort", resolve),
      );
    });

    await launchReceptionBudget(notCancelled, 1).receive();

    expect(deadline?.aborted).toBe(true);
  });

  it("waits past the launch deadline for a swap that has begun", async () => {
    const deadlinePassed = Promise.withResolvers<void>();
    const swapping = Promise.withResolvers<void>();
    let swapped = false;
    setReceptionCycle((_, signal) =>
      changingFiles(async () => {
        signal?.addEventListener("abort", () => deadlinePassed.resolve());
        await swapping.promise;
        swapped = true;
      }),
    );

    const received = launchReceptionBudget(notCancelled, 1)
      .receive()
      .then(() => swapped);
    await deadlinePassed.promise;
    await setImmediate();
    swapping.resolve();

    expect(await received).toBe(true);
  });

  it("on launch cancel stops the cycle's new swaps and its own wait at once", async () => {
    let deadline: AbortSignal | undefined;
    const cycleStarted = Promise.withResolvers<void>();
    const fetching = Promise.withResolvers<void>();
    setReceptionCycle(async (_, signal) => {
      deadline = signal;
      cycleStarted.resolve();
      await fetching.promise;
    });
    const cancel = new AbortController();

    const received = launchReceptionBudget(cancel.signal, 60_000).receive();
    await cycleStarted.promise;
    cancel.abort();

    expect(await received).toEqual({ kind: "skipped" });
    expect(deadline?.aborted).toBe(true);
    fetching.resolve();
  });

  it("skips the launch step without a sync server", async () => {
    const ran: string[] = [];
    setReceptionCycle(async (trigger) => {
      ran.push(trigger);
    });
    storeState.syncServerUrl = null;

    await launchReceptionBudget(notCancelled, 1).receive();

    expect(ran).toEqual([]);
  });
});
