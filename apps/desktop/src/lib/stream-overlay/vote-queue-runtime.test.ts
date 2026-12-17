import {
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
  jest,
  mock,
  setSystemTime,
} from "bun:test";
import { createInstance } from "i18next";
import type { QueuedVote } from "./vote-queue";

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
const toasts: string[] = [];
mock.module("@deadlock-mods/ui/components/sonner", () => ({
  toast: { info: (message: string) => toasts.push(message) },
}));

const { runVoteQueue } = await import("./vote-queue-runtime");
const { cancelStreamVote, startStreamVoteQueue } =
  await import("./vote-queue-actions");
const { QUEUE_PAUSE_MS } = await import("./vote-queue");
const { useStreamVoteQueue } = await import("./vote-queue-store");
const { useStreamVote } = await import("./vote-store");
const { openVote } = await import("./vote");

const i18n = createInstance();
await i18n.init({ resources: {} });
const t = i18n.t;

const START = 1_000_000;
const queued = (heroKey: string): QueuedVote => ({
  heroKey,
  remoteIds: ["1", "2"],
  champion: false,
});

let listeners: number | undefined;
let stop: () => void = noop;

const startQueue = (...heroes: string[]) => {
  stop = runVoteQueue(() => ({ phase: "menu", ready: true, listeners, t }));
  startStreamVoteQueue(heroes.map(queued), false, t);
};

const openHero = () => useStreamVote.getState().vote?.heroKey ?? null;
const closeVote = () => useStreamVote.setState({ vote: null });
const wait = (ms: number) => {
  setSystemTime(new Date(Date.now() + ms));
  jest.advanceTimersByTime(ms);
};

beforeEach(() => {
  jest.useFakeTimers();
  setSystemTime(new Date(START));
  listeners = 1;
  toasts.length = 0;
});

afterEach(() => {
  stop();
  useStreamVote.setState({ vote: null });
  useStreamVoteQueue.setState({ queue: null });
  jest.useRealTimers();
  setSystemTime();
});

describe("heroes in turn", () => {
  it("opens the next hero's vote only once the pause is over", () => {
    startQueue("Haze", "Mina");
    expect(openHero()).toBe("Haze");

    closeVote();
    wait(QUEUE_PAUSE_MS - 1);
    expect(openHero()).toBeNull();

    wait(1);
    expect(openHero()).toBe("Mina");
  });

  it("opens nothing after the streamer cancels the queue's vote", () => {
    startQueue("Haze", "Mina");
    const vote = useStreamVote.getState().vote;
    if (vote) cancelStreamVote(vote.id);

    wait(QUEUE_PAUSE_MS * 2);
    expect(openHero()).toBeNull();
    expect(useStreamVoteQueue.getState().queue).toBeNull();
  });

  it("keeps going when a vote of the streamer's own is cancelled during the pause", () => {
    startQueue("Haze", "Mina");
    closeVote();
    wait(1000);
    const manual = openVote({
      id: "manual",
      heroKey: "Seven",
      remoteIds: ["3", "4"],
      durationS: 60,
      now: Date.now(),
    });
    useStreamVote.setState({ vote: manual });
    cancelStreamVote(manual.id);

    expect(useStreamVoteQueue.getState().queue).not.toBeNull();
    wait(QUEUE_PAUSE_MS - 1000);
    expect(openHero()).toBe("Mina");
  });

  it("stops, and says so, when a vote closes with nobody listening", () => {
    startQueue("Haze", "Mina");
    listeners = 0;
    closeVote();

    expect(useStreamVoteQueue.getState().queue).toBeNull();
    expect(toasts).toEqual(["streamOverlay.vote.queueStopped"]);
    wait(QUEUE_PAUSE_MS);
    expect(openHero()).toBeNull();
  });

  it("says nothing when the last hero's vote closes with nobody listening", () => {
    startQueue("Haze", "Mina");
    closeVote();
    wait(QUEUE_PAUSE_MS);
    toasts.length = 0;
    listeners = 0;
    closeVote();

    expect(useStreamVoteQueue.getState().queue).toBeNull();
    expect(toasts).toEqual([]);
  });
});
