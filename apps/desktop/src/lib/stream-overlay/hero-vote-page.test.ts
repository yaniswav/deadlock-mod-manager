import { describe, expect, it, setSystemTime, afterEach } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";

const OVERLAY_JS = join(
  import.meta.dir,
  "../../../src-tauri/src/stream_overlay/page/overlay.js",
);

interface Posted {
  voteId: string;
  option: number;
  counts: number[];
}

interface Hero {
  command: string;
  ballots: Map<string, number>;
}

interface Session {
  heroes: Hero[] | null;
  ballots: Map<string, number>;
}

interface PageVote {
  id: string;
  endsAt: number;
  options: { label: string }[];
  heroes?: {
    id: string;
    heroName: string;
    command: string;
    options: { label: string }[];
    champion: boolean;
  }[];
}

interface Harness {
  sync: (vote: PageVote | null) => void;
  chat: (user: string, text: string) => void;
  finish: () => void;
  session: () => Session | null;
  posted: Posted[];
  parse: (
    command: string,
    commands: string[],
  ) => { command: string; option: number } | null;
}

const source = readFileSync(OVERLAY_JS, "utf8");
const slice = (from: string, to: string) => {
  const start = source.indexOf(from);
  const end = source.indexOf(to, start);
  expect(start).toBeGreaterThan(-1);
  expect(end).toBeGreaterThan(start);
  return source.slice(start, end);
};

/** The page's vote session, chat parsing and final posts, run with stubbed neighbours. */
const load = (): Harness => {
  // oxlint-disable-next-line no-new-func
  const build = new Function(`
    const MAX_VOTE_OPTIONS = 4;
    ${slice("const INVISIBLE_CHARS", "\n")}
    ${slice("const VOTE_COMMAND", "\nconst ")}
    ${slice("const HERO_VOTE_COMMAND", "\n")}
    const isVote = (vote) => vote !== null;
    const isRecord = (value) => typeof value === "object" && value !== null;
    const isText = (value) => typeof value === "string" && value !== "";
    const flagOn = () => true;
    const renderVote = () => {};
    const queueVoteProgress = () => {};
    const showSkinPopup = () => {};
    const isTestVote = () => false;
    const demo = false;
    const postedVoteIds = new Set();
    const posted = [];
    const postVote = (voteId, option, counts) => posted.push({ voteId, option, counts });
    let voteSession = null;
    ${slice("function tallies(", "\n// The app's Undo")}
    ${slice("const WITHDRAWN_VOTE_KEEP_MS", "\n// The app shows the count")}
    ${slice("function finishVoteIfDue(", "\n// A final result retries")}
    ${slice("function onChatMessage(", "\nfunction applyFrame")}
    return {
      sync: syncVoteSession,
      chat: onChatMessage,
      finish: finishVoteIfDue,
      session: () => voteSession,
      posted,
      parse: parseHeroVote,
    };
  `);
  return build();
};

const options = [{ label: "A" }, { label: "B" }, { label: "C" }];
const groupVote: PageVote = {
  id: "v",
  endsAt: 10_000,
  options,
  heroes: [
    {
      id: "v:Haze",
      heroName: "Haze",
      command: "haze",
      options,
      champion: true,
    },
    {
      id: "v:Lady Geist",
      heroName: "Lady Geist",
      command: "ladygeist",
      options,
      champion: false,
    },
  ],
};

afterEach(() => setSystemTime());

describe("parseHeroVote", () => {
  const { parse } = load();
  const commands = ["haze", "ladygeist"];

  it("ignores an unknown hero, a bare number and an option out of range", () => {
    expect(parse("!mina 2", commands)).toBeNull();
    expect(parse("!2", commands)).toBeNull();
    expect(parse("!haze 5", commands)).toBeNull();
    expect(parse("!haze 12", commands)).toBeNull();
  });
});

describe("a vote on several heroes", () => {
  it("keeps one ballot per viewer per hero, the last one", () => {
    setSystemTime(1_000);
    const page = load();
    page.sync(groupVote);
    page.chat("twitch:a", "!haze 1");
    page.chat("twitch:a", "!haze 3");
    page.chat("twitch:a", "!Lady Geist 2");
    page.chat("twitch:b", "!haze2");
    const heroes = page.session()?.heroes ?? [];
    expect([...(heroes[0]?.ballots ?? [])]).toEqual([
      ["twitch:a", 2],
      ["twitch:b", 1],
    ]);
    expect([...(heroes[1]?.ballots ?? [])]).toEqual([["twitch:a", 1]]);
  });

  it("does not count a bare !2", () => {
    setSystemTime(1_000);
    const page = load();
    page.sync(groupVote);
    page.chat("twitch:a", "!2");
    const session = page.session();
    expect(session?.ballots.size).toBe(0);
    expect(session?.heroes?.every((hero) => hero.ballots.size === 0)).toBe(
      true,
    );
  });

  it("posts each voted hero's result once at the end, and nothing for a hero nobody voted for", () => {
    setSystemTime(1_000);
    const page = load();
    page.sync(groupVote);
    page.chat("twitch:a", "!haze 2");
    setSystemTime(11_000);
    page.finish();
    page.finish();
    expect(page.posted).toEqual([
      { voteId: "v:Haze", option: 1, counts: [0, 1, 0] },
    ]);
  });

  it("posts the current skin when two others tie", () => {
    setSystemTime(1_000);
    const page = load();
    page.sync(groupVote);
    page.chat("twitch:a", "!haze 2");
    page.chat("twitch:b", "!haze 3");
    setSystemTime(11_000);
    page.finish();
    expect(page.posted).toEqual([
      { voteId: "v:Haze", option: 0, counts: [0, 1, 1] },
    ]);
  });

  it("keeps the single vote's !2 and its silence when nobody voted", () => {
    setSystemTime(1_000);
    const page = load();
    page.sync({ id: "s", endsAt: 10_000, options });
    page.chat("twitch:a", "!haze 2");
    setSystemTime(11_000);
    page.finish();
    expect(page.posted).toEqual([]);
    const voted = load();
    setSystemTime(1_000);
    voted.sync({ id: "s", endsAt: 10_000, options });
    voted.chat("twitch:a", "!2");
    setSystemTime(11_000);
    voted.finish();
    expect(voted.posted).toEqual([
      { voteId: "s", option: 1, counts: [0, 1, 0] },
    ]);
  });
});
