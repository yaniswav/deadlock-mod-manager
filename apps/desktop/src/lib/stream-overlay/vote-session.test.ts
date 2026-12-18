import { afterEach, describe, expect, it, setSystemTime } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";

const OVERLAY_JS = join(
  import.meta.dir,
  "../../../src-tauri/src/stream_overlay/page/overlay.js",
);

interface VoteSession {
  id: string;
  ballots: Map<string, number>;
  step?: VoteStep;
}

interface VoteStep {
  index: number;
  total: number;
  next: string | null;
}

interface PageVote {
  id: string;
  endsAt: number;
  options: { label: string }[];
  step?: VoteStep;
}

interface VoteSessionHarness {
  sync: (vote: PageVote | null) => void;
  session: () => VoteSession | null;
}

/** The page's vote session code, from the withdrawn-vote stash to castVote, run with stubbed neighbours. */
const loadVoteSession = (): VoteSessionHarness => {
  const source = readFileSync(OVERLAY_JS, "utf8");
  const start = source.indexOf("const WITHDRAWN_VOTE_KEEP_MS");
  const end = source.indexOf("\nfunction castVote", start);
  expect(start).toBeGreaterThan(-1);
  // oxlint-disable-next-line no-new-func
  const build = new Function(`
    const MAX_VOTE_OPTIONS = 4;
    const isVote = (vote) => vote !== null;
    const finishVoteIfDue = () => {};
    let voteSession = null;
    ${source.slice(start, end)}
    return { sync: syncVoteSession, session: () => voteSession };
  `);
  return build();
};

/** The page's English labels and the queue lines it draws from a vote's step. */
const loadVoteQueueLines = (): ((step?: VoteStep) => {
  step: string;
  next: string;
}) => {
  const source = readFileSync(OVERLAY_JS, "utf8");
  const slice = (from: string, through: string) => {
    const start = source.indexOf(from);
    expect(start).toBeGreaterThan(-1);
    return source.slice(start, source.indexOf(through, start) + through.length);
  };
  // oxlint-disable-next-line no-new-func
  const build = new Function(`
    ${slice("const DEFAULT_LABELS", "\n};")}
    const labels = DEFAULT_LABELS;
    const isRecord = (value) => typeof value === "object" && value !== null;
    ${slice("function label(", "\n}")}
    ${slice("function voteQueueLines(", "\n}")}
    ${slice("function voteStepOf(", "\n}")}
    ${slice("function isText(", "\n}")}
    return voteQueueLines;
  `);
  return build();
};

const vote = (id: string, endsAt: number): PageVote => ({
  id,
  endsAt,
  options: [{ label: "A" }, { label: "B" }],
});

describe("overlay page vote session", () => {
  afterEach(() => {
    setSystemTime();
  });

  it("keeps chat's ballots when a cancelled vote is undone", () => {
    setSystemTime(new Date(1_000_000));
    const page = loadVoteSession();
    page.sync(vote("v1", 1_060_000));
    page.session()?.ballots.set("viewer", 1);

    page.sync(null);
    expect(page.session()).toBeNull();
    setSystemTime(new Date(1_008_000));
    page.sync(vote("v1", 1_060_000));

    expect(page.session()?.ballots.get("viewer")).toBe(1);
  });

  it("starts empty when another vote replaces the cancelled one", () => {
    setSystemTime(new Date(1_000_000));
    const page = loadVoteSession();
    page.sync(vote("v1", 1_060_000));
    page.session()?.ballots.set("viewer", 1);

    page.sync(null);
    page.sync(vote("v2", 1_060_000));
    page.sync(null);
    page.sync(vote("v1", 1_060_000));

    expect(page.session()?.ballots.size).toBe(0);
  });

  it("keeps chat's ballots until the vote's end when the app takes long to bring it back", () => {
    setSystemTime(new Date(1_000_000));
    const page = loadVoteSession();
    page.sync(vote("v1", 1_060_000));
    page.session()?.ballots.set("viewer", 1);

    page.sync(null);
    setSystemTime(new Date(1_040_000));
    page.sync(vote("v1", 1_060_000));

    expect(page.session()?.ballots.get("viewer")).toBe(1);
  });

  it("starts empty once the vote's end and the undo window have passed", () => {
    setSystemTime(new Date(1_000_000));
    const page = loadVoteSession();
    page.sync(vote("v1", 1_005_000));
    page.session()?.ballots.set("viewer", 1);

    page.sync(null);
    setSystemTime(new Date(1_011_000));
    page.sync(vote("v1", 1_060_000));

    expect(page.session()?.ballots.size).toBe(0);
  });

  it("keeps the queue step the app sends with the vote", () => {
    const page = loadVoteSession();
    const step = { index: 2, total: 3, next: "Haze" };
    page.sync({ ...vote("v1", Date.now() + 60_000), step });

    expect(page.session()?.step).toEqual(step);
  });
});

describe("overlay page vote queue lines", () => {
  const queueLines = loadVoteQueueLines();

  it("shows the place in the queue and the next hero", () => {
    expect(queueLines({ index: 1, total: 3, next: "Haze" })).toEqual({
      step: "1/3",
      next: "Next: Haze",
    });
  });

  it("drops the next line on the last hero", () => {
    expect(queueLines({ index: 3, total: 3, next: null })).toEqual({
      step: "3/3",
      next: "",
    });
  });

  it("draws nothing for a vote outside a queue", () => {
    expect(queueLines(undefined)).toEqual({ step: "", next: "" });
  });
});

/** How many of the vote's optional lines (next hero, tie rule, hint's second line) the page hides. */
const loadVoteTrimLevel = (): ((
  overflow: number,
  nextHeight: number,
  tieHeight: number,
) => number) => {
  const source = readFileSync(OVERLAY_JS, "utf8");
  const start = source.indexOf("function voteTrimLevel(");
  expect(start).toBeGreaterThan(-1);
  // oxlint-disable-next-line no-new-func
  const build = new Function(`
    ${source.slice(start, source.indexOf("\n}", start) + 2)}
    return voteTrimLevel;
  `);
  return build();
};

describe("overlay page vote fit", () => {
  const trimLevel = loadVoteTrimLevel();

  it("hides nothing when the vote fits", () => {
    expect(trimLevel(0, 30, 30)).toBe(0);
    expect(trimLevel(-40, 30, 30)).toBe(0);
  });

  it("hides the next hero line first", () => {
    expect(trimLevel(20, 30, 30)).toBe(1);
  });

  it("hides the tie rule when the next line is not enough", () => {
    expect(trimLevel(50, 30, 30)).toBe(2);
    expect(trimLevel(20, 0, 30)).toBe(2);
  });

  it("clamps the hint to one line as a last resort", () => {
    expect(trimLevel(61, 30, 30)).toBe(3);
    expect(trimLevel(500, 30, 30)).toBe(3);
  });
});
