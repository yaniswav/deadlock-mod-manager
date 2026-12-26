import { describe, expect, it, setSystemTime, afterEach } from "bun:test";
import { slice } from "./overlay-page-chat.test-support";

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
  /** The app's counts by vote id. */
  count: (
    counts: Record<
      string,
      { tallies: readonly (number | string)[] | string | null }
    >,
  ) => void;
  chat: (user: string, text: string) => void;
  finish: () => void;
  session: () => Session | null;
  /** The counts the page draws, for the vote or each of its heroes. */
  shown: () => number[][];
  posted: Posted[];
  parse: (
    command: string,
    commands: string[],
  ) => { command: string; option: number } | null;
}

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
      count: syncVoteCounts,
      chat: onChatMessage,
      finish: finishVoteIfDue,
      session: () => voteSession,
      shown: () => countedParts(voteSession).map(shownTallies),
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

  it("draws the app's fuller count after a reload, but posts only its own", () => {
    setSystemTime(1_000);
    const page = load();
    page.sync(groupVote);
    page.count({ "v:Haze": { tallies: [1, 5, 0] } });
    page.chat("twitch:a", "!haze 3");
    page.chat("twitch:a", "!ladygeist 2");
    expect(page.shown()).toEqual([
      [1, 5, 0],
      [0, 1, 0],
    ]);
    setSystemTime(11_000);
    page.finish();
    expect(page.posted[0]).toEqual({
      voteId: "v:Haze",
      option: 2,
      counts: [0, 0, 1],
    });
  });

  it("follows the app's count of a single vote and ignores a broken one", () => {
    setSystemTime(1_000);
    const page = load();
    const single = { id: "s", endsAt: 10_000, options };
    page.sync(single);
    page.chat("twitch:a", "!1");
    page.count({ s: { tallies: [0, 4, 0] } });
    expect(page.shown()).toEqual([[0, 4, 0]]);
    for (const tallies of [[0, 9], [0, -9, 99], ["9", 9, 9], "999", null]) {
      page.count({ s: { tallies } });
      expect(page.shown()).toEqual([[1, 0, 0]]);
    }
  });

  it("takes the app's last count after the vote closed, while it is still drawn", () => {
    setSystemTime(1_000);
    const page = load();
    page.sync({ id: "s", endsAt: 10_000, options });
    page.count({ s: { tallies: [3, 3, 0] } });
    setSystemTime(11_000);
    page.sync(null);
    page.count({ s: { tallies: [3, 4, 0] } });
    expect(page.shown()).toEqual([[3, 4, 0]]);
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

/** The options in front, the winner and the crown, as the page marks them. */
const standing = (
  counts: number[],
  champion: boolean,
  open: boolean,
): { leads: boolean[]; winner: number; crown: number } => {
  // oxlint-disable-next-line no-new-func
  const build = new Function(
    `${slice("function leadingOption(", "\n// The app's Undo")}
    return voteStanding;`,
  );
  return build()(counts, champion, open);
};

describe("voteTitle", () => {
  // oxlint-disable-next-line no-new-func
  const title: (
    vote: { champion: boolean; heroName: string; options: object[] },
    winner: number,
  ) => string = new Function(`
    const label = (key, values) => [key, ...Object.values(values)].join(" ");
    ${slice("function voteTitle(", "\nfunction ")}
    return voteTitle;
  `)();
  const vote = { champion: true, heroName: "Haze", options };

  it("asks while chat votes, then names what chat chose", () => {
    expect(title(vote, -1)).toBe("keepOrSwap Haze");
    expect(title({ ...vote, champion: false }, -1)).toBe("nextHeroSkin Haze");
    expect(title(vote, 1)).toBe("chatPicked B");
    expect(title(vote, 0)).toBe("chatKept A");
    expect(title({ ...vote, champion: false }, 0)).toBe("chatPicked A");
  });
});

describe("voteStanding", () => {
  it("marks who is in front while chat votes, and the winner only at the end", () => {
    const open = standing([7, 12, 4], true, true);
    expect(open.leads).toEqual([false, true, false]);
    expect(open.winner).toBe(-1);
    expect(standing([7, 12, 4], true, false).winner).toBe(1);
  });

  it("marks nobody without a vote", () => {
    for (const open of [true, false]) {
      const { leads, winner } = standing([0, 0], true, open);
      expect(leads).toEqual([false, false]);
      expect(winner).toBe(-1);
    }
  });

  it("puts tied options in front together until the current skin wins the tie", () => {
    expect(standing([0, 5, 5], true, true).leads).toEqual([false, true, true]);
    const closed = standing([0, 5, 5], true, false);
    expect(closed.winner).toBe(0);
    expect(closed.leads).toEqual([true, false, false]);
  });

  it("crowns the current skin until another one wins", () => {
    expect(standing([1, 5], true, true).crown).toBe(0);
    expect(standing([1, 5], true, false).crown).toBe(-1);
    expect(standing([5, 1], true, false).crown).toBe(0);
    expect(standing([5, 1], false, true).crown).toBe(-1);
  });
});
