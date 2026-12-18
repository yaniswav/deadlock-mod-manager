import { afterEach, beforeEach, describe, expect, it, jest } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";

const source = readFileSync(
  join(
    import.meta.dir,
    "../../../src-tauri/src/stream_overlay/page/overlay.js",
  ),
  "utf8",
);
const functionSource = (name: string) => {
  const start = source.indexOf(`function ${name}(`);
  expect(start).toBeGreaterThan(-1);
  return source.slice(start, source.indexOf("\n}", start) + 2);
};

interface FeedHarness {
  lose: () => void;
  reject: () => void;
  frames: string[];
}

/** What the page does once its feed is gone, with a vote that ends at `endsAt`. */
const loadFeed = (endsAt: number | null): FeedHarness => {
  // oxlint-disable-next-line no-new-func
  const build = new Function(
    "endsAt",
    `
    const window = globalThis;
    const frames = [];
    const publishFrame = (frame) => frames.push(frame);
    const voteSession = endsAt === null ? null : { endsAt };
    let feedStaleTimer = null;
    const FEED_GRACE_MS = 8000;
    const token = "t";
    let eventsAttempts = 0;
    const countsVotes = () => true;
    const backoff = () => 1000;
    let fail = () => {};
    class EventSource {
      static CLOSED = 2;
      readyState = 2;
      addEventListener(type, listener) {
        if (type === "error") fail = listener;
      }
    }
    ${functionSource("loseFeed")}
    ${functionSource("connectEvents")}
    connectEvents();
    return { lose: loseFeed, reject: () => fail(), frames };
  `,
  );
  return build(endsAt);
};

describe("a page that lost the app", () => {
  beforeEach(() => {
    jest.useFakeTimers();
  });
  afterEach(() => {
    jest.useRealTimers();
  });

  it("clears its widgets at once without an open vote", () => {
    const ended = loadFeed(Date.now() - 1);
    const none = loadFeed(null);
    ended.lose();
    none.lose();
    expect(ended.frames).toEqual(["null"]);
    expect(none.frames).toEqual(["null"]);
  });

  it("keeps counting an open vote until it ends, however often the feed fails", () => {
    const page = loadFeed(Date.now() + 60_000);
    page.lose();
    jest.advanceTimersByTime(30_000);
    page.lose();
    jest.advanceTimersByTime(29_000);
    expect(page.frames).toEqual([]);
    jest.advanceTimersByTime(1_000);
    expect(page.frames).toEqual(["null"]);
  });
});

describe("a page the app refuses", () => {
  it("clears an open vote at once, since its count can never reach the app", () => {
    jest.useFakeTimers();
    const page = loadFeed(Date.now() + 60_000);
    page.reject();
    expect(page.frames).toEqual(["null"]);
    jest.useRealTimers();
  });
});

interface HeroBlocksHarness {
  render: (session: { id: string; heroes: { name: string }[] }) => void;
  shown: () => string[];
}

const loadHeroBlocks = (): HeroBlocksHarness => {
  // oxlint-disable-next-line no-new-func
  const build = new Function(`
    let blocks = [];
    const ui = {
      vote: { classList: { remove() {} }, dataset: {} },
      voteHeroes: { dataset: {}, replaceChildren: (...next) => { blocks = next; } },
    };
    const heroVoteBlock = (hero) => {
      hero.tiles = [];
      hero.block = { name: hero.name, classList: { toggle() {} } };
      return hero.block;
    };
    const tallies = () => [0];
    const leadingOption = () => 0;
    const label = () => "";
    const votesText = () => "";
    const voteHint = () => "";
    const setText = () => {};
    const renderVoteClock = () => {};
    const renderVoteRow = () => {};
    ${functionSource("renderHeroVotes")}
    return {
      render: (session) => renderHeroVotes(session, true),
      shown: () => blocks.map((block) => block.name),
    };
  `);
  return build();
};

describe("the heroes of a vote", () => {
  it("are drawn again when the vote comes back as a new session under its id", () => {
    const page = loadHeroBlocks();
    page.render({ id: "v", heroes: [{ name: "Haze" }, { name: "Mina" }] });
    page.render({ id: "v", heroes: [{ name: "Haze" }, { name: "Violet" }] });
    expect(page.shown()).toEqual(["Haze", "Violet"]);
  });
});
