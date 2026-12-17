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
}

interface PageVote {
  id: string;
  endsAt: number;
  options: { label: string }[];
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

  it("starts empty once the undo window has passed", () => {
    setSystemTime(new Date(1_000_000));
    const page = loadVoteSession();
    page.sync(vote("v1", 1_060_000));
    page.session()?.ballots.set("viewer", 1);

    page.sync(null);
    setSystemTime(new Date(1_011_000));
    page.sync(vote("v1", 1_060_000));

    expect(page.session()?.ballots.size).toBe(0);
  });
});
