import {
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
  mock,
  setSystemTime,
} from "bun:test";
import { createInstance } from "i18next";
import type { HeroVote, OpenVote } from "./types";
import { QUEUE_PAUSE_MS, type VoteQueue } from "./vote-queue";

const noop = () => undefined;
const loggerMock = {
  withMetadata() {
    return this;
  },
  withError() {
    return this;
  },
  warn: noop,
  error: noop,
  info: noop,
  debug: noop,
  trace: noop,
};
mock.module("@tauri-apps/plugin-store", () => ({
  getStore: async () => ({
    get: async () => undefined,
    set: async () => {},
    delete: async () => {},
  }),
}));
mock.module("@/lib/logger", () => ({
  createLogger: () => loggerMock,
  default: loggerMock,
}));
mock.module("@tauri-apps/plugin-log", () => ({
  debug: noop,
  error: noop,
  info: noop,
  trace: noop,
  warn: noop,
}));
mock.module("@/lib/plugins", () => ({ getPlugins: () => [] }));

type ToastOptions = { action?: { onClick: () => void } };
const shown: { message: string; options: ToastOptions }[] = [];
const errors: string[] = [];
mock.module("@deadlock-mods/ui/components/sonner", () => ({
  toast: Object.assign(
    (message: string, options: ToastOptions) =>
      shown.push({ message, options }),
    { error: (message: string) => errors.push(message), info: noop },
  ),
}));

const { usePersistedStore } = await import("@/lib/store");
const { cancelVoteWithUndo, turnOverlayOff } =
  await import("./vote-queue-actions");
const { useStreamVoteQueue } = await import("./vote-queue-store");
const { useStreamVote } = await import("./vote-store");

const i18n = createInstance();
await i18n.init({ resources: {} });
const t = i18n.t;

const START = 1_000_000;
const haze: HeroVote = {
  heroKey: "Haze",
  remoteIds: ["1", "2"],
  champion: false,
};
const vote: OpenVote = {
  ...haze,
  id: "vote-1",
  endsAt: START + 5000,
};
const queue: VoteQueue = {
  votes: [haze, { ...haze, heroKey: "Mina" }],
  index: 0,
  voteId: vote.id,
  nextAt: null,
  auto: false,
};
const overlayOn = () => usePersistedStore.getState().streamOverlayEnabled;
const undo = () => shown.at(-1)?.options.action?.onClick();

/** What the overlay runtime's unmount does once the switch is off. */
const runtimeUnmount = () => {
  useStreamVoteQueue.setState({ queue: null });
  useStreamVote.setState({ vote: null });
};

describe("turning the overlay off during a vote", () => {
  let stopRuntime: () => void = noop;

  beforeEach(() => {
    setSystemTime(new Date(START));
    shown.length = 0;
    errors.length = 0;
    usePersistedStore.setState({ streamOverlayEnabled: true });
    useStreamVoteQueue.setState({ queue });
    useStreamVote.setState({ vote });
    stopRuntime = usePersistedStore.subscribe((state, previous) => {
      // On too: in dev, StrictMode mounts the runtime twice.
      if (state.streamOverlayEnabled !== previous.streamOverlayEnabled) {
        runtimeUnmount();
      }
    });
  });

  afterEach(() => {
    stopRuntime();
    runtimeUnmount();
    setSystemTime();
  });

  it("is instant, and Undo brings back the overlay, the vote and its queue", () => {
    cancelVoteWithUndo(vote, t, { turnOff: true });
    expect(overlayOn()).toBe(false);
    expect(useStreamVote.getState().vote).toBeNull();

    undo();
    expect(overlayOn()).toBe(true);
    expect(useStreamVote.getState().vote).toEqual(vote);
    expect(useStreamVoteQueue.getState().queue).toEqual(queue);
    expect(errors).toEqual([]);
  });

  it("keeps a queue that was paused behind the streamer's own vote", () => {
    const paused = { ...queue, index: 1, voteId: null, nextAt: START + 3000 };
    useStreamVoteQueue.setState({ queue: paused });
    cancelVoteWithUndo(vote, t, { turnOff: true });
    undo();
    expect(useStreamVoteQueue.getState().queue).toEqual(paused);
  });

  it("changes nothing when Undo comes after the vote's end", () => {
    cancelVoteWithUndo(vote, t, { turnOff: true });
    setSystemTime(new Date(vote.endsAt));
    undo();
    expect(overlayOn()).toBe(false);
    expect(useStreamVote.getState().vote).toBeNull();
    expect(useStreamVoteQueue.getState().queue).toBeNull();
    expect(errors).toEqual(["streamOverlay.vote.undoTooLate"]);
  });

  it("never replaces a vote opened since", () => {
    cancelVoteWithUndo(vote, t, { turnOff: true });
    usePersistedStore.setState({ streamOverlayEnabled: true });
    const newer = { ...vote, id: "vote-2" };
    useStreamVote.setState({ vote: newer });
    undo();
    expect(useStreamVote.getState().vote).toEqual(newer);
    expect(useStreamVoteQueue.getState().queue).toBeNull();
  });

  it("offers no Undo while the result is already being counted", () => {
    setSystemTime(new Date(vote.endsAt));
    cancelVoteWithUndo(vote, t, { turnOff: true });
    expect(overlayOn()).toBe(false);
    expect(shown.at(-1)?.options.action).toBeUndefined();
  });

  it("between two queued votes, says so and Undo opens the next one after a new pause", () => {
    const paused = { ...queue, index: 1, voteId: null, nextAt: START + 1000 };
    useStreamVote.setState({ vote: null });
    useStreamVoteQueue.setState({ queue: paused });
    turnOverlayOff(t);
    expect(overlayOn()).toBe(false);
    expect(shown.at(-1)?.message).toBe("streamOverlay.vote.queueStoppedByOff");

    setSystemTime(new Date(START + 2000));
    undo();
    expect(overlayOn()).toBe(true);
    expect(useStreamVoteQueue.getState().queue).toEqual({
      ...paused,
      nextAt: START + 2000 + QUEUE_PAUSE_MS,
    });
  });

  it("between two queued votes, Undo never replaces a vote opened since", () => {
    const paused = { ...queue, index: 1, voteId: null, nextAt: START + 1000 };
    useStreamVote.setState({ vote: null });
    useStreamVoteQueue.setState({ queue: paused });
    turnOverlayOff(t);
    usePersistedStore.setState({ streamOverlayEnabled: true });
    useStreamVote.setState({ vote });
    undo();
    expect(useStreamVote.getState().vote).toEqual(vote);
    expect(useStreamVoteQueue.getState().queue).toBeNull();
    expect(errors).toEqual(["streamOverlay.vote.undoTooLate"]);
  });

  it("keeps the next heroes when the vote already ended without a result", () => {
    setSystemTime(new Date(vote.endsAt));
    turnOverlayOff(t);
    expect(useStreamVote.getState().vote).toBeNull();
    undo();
    expect(overlayOn()).toBe(true);
    expect(useStreamVote.getState().vote).toBeNull();
    expect(useStreamVoteQueue.getState().queue).toEqual({
      ...queue,
      index: 1,
      voteId: null,
      nextAt: vote.endsAt + QUEUE_PAUSE_MS,
    });
  });

  it("without a vote or a queue, just turns off", () => {
    useStreamVote.setState({ vote: null });
    useStreamVoteQueue.setState({ queue: null });
    turnOverlayOff(t);
    expect(overlayOn()).toBe(false);
    expect(shown).toEqual([]);
  });

  it("does not bring back a vote cancelled on its own once the overlay is off", () => {
    cancelVoteWithUndo(vote, t);
    expect(overlayOn()).toBe(true);
    usePersistedStore.setState({ streamOverlayEnabled: false });
    undo();
    expect(overlayOn()).toBe(false);
    expect(useStreamVote.getState().vote).toBeNull();
  });
});
