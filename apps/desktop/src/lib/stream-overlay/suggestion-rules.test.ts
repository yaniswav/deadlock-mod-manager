import { describe, expect, it } from "bun:test";
import { ModStatus } from "@/types/mods";
import {
  approvalDecision,
  finishedSuggestionIds,
  judgeSuggestedFiles,
  judgeSuggestedMod,
  MAX_OPEN_SUGGESTIONS,
  mayAutoApprove,
  newSuggestion,
  openSuggestionCount,
  preferSuggestion,
  readySuggestionIds,
  type StreamSuggestion,
  type SuggestedMod,
  SUGGESTION_COOLDOWN_MS,
  SUGGESTION_LOOKUP_SPACING_MS,
  type SuggestionIntake,
  suggestionDenial,
  suggestionApplyStep,
  suggestionStatus,
  unreviewedSuggestionIds,
} from "./suggestion-rules";

const MB = 1024 * 1024;

const catalogMod = (overrides: Partial<SuggestedMod> = {}): SuggestedMod => ({
  remoteId: "512345",
  name: "Fixture Haze Skin",
  category: "Skins",
  hero: "Haze",
  isNSFW: false,
  isAudio: false,
  isMap: false,
  downloadable: true,
  thumbnailUrl: "https://images.gamebanana.com/fixture.jpg",
  images: [],
  withheld: null,
  ...overrides,
});

const suggestion = (
  remoteId: string,
  overrides: Partial<StreamSuggestion> = {},
): StreamSuggestion => ({
  remoteId,
  hero: "Haze",
  name: `Skin ${remoteId}`,
  image: null,
  by: "Fixture Viewer",
  platform: "twitch",
  at: 0,
  status: "pending",
  ...overrides,
});

const intake = (
  overrides: Partial<SuggestionIntake> = {},
): SuggestionIntake => ({
  queue: [],
  library: new Map(),
  inFlight: new Set(),
  lastByViewer: new Map(),
  lastLookupAt: null,
  ...overrides,
});

const request = { viewerKey: "twitch:fixture_viewer", remoteId: "1", now: 0 };

describe("judgeSuggestedMod", () => {
  it("accepts a hero skin and names its hero", () => {
    expect(judgeSuggestedMod(catalogMod())).toEqual({
      kind: "ok",
      hero: "Haze",
    });
    expect(
      judgeSuggestedMod(
        catalogMod({
          category: "Model Replacement",
          hero: null,
          name: "Haze but cooler",
        }),
      ),
    ).toEqual({ kind: "ok", hero: "Haze" });
  });

  it("turns away NSFW, unavailable, non-skin and hero-less mods", () => {
    const reasonFor = (overrides: Partial<SuggestedMod>) => {
      const verdict = judgeSuggestedMod(catalogMod(overrides));
      return verdict.kind === "rejected" ? verdict.reason : null;
    };
    expect(reasonFor({ isNSFW: true })).toBe("nsfw");
    expect(reasonFor({ downloadable: false })).toBe("unavailable");
    expect(
      reasonFor({
        withheld: { rules: [], notes: "", withheldBy: null, withheldAt: null },
      }),
    ).toBe("unavailable");
    expect(reasonFor({ category: "HUD" })).toBe("notASkin");
    expect(reasonFor({ isAudio: true })).toBe("notASkin");
    expect(reasonFor({ isMap: true })).toBe("notASkin");
    expect(reasonFor({ hero: null, name: "Pink outfit" })).toBe("noHero");
  });
});

describe("judgeSuggestedFiles", () => {
  it("allows up to 400 MB, and an unknown size", () => {
    expect(
      judgeSuggestedFiles([{ size: 400 * MB, isArchived: false }]),
    ).toBeNull();
    expect(judgeSuggestedFiles([{ size: 0, isArchived: false }])).toBeNull();
    expect(judgeSuggestedFiles([{ size: 401 * MB, isArchived: false }])).toBe(
      "tooBig",
    );
  });

  it("passes when one current file fits and ignores archived ones", () => {
    expect(
      judgeSuggestedFiles([
        { size: 900 * MB, isArchived: false },
        { size: 10 * MB, isArchived: false },
      ]),
    ).toBeNull();
    expect(
      judgeSuggestedFiles([
        { size: 900 * MB, isArchived: false },
        { size: 10 * MB, isArchived: true },
      ]),
    ).toBe("tooBig");
    expect(judgeSuggestedFiles([{ size: 1, isArchived: true }])).toBe(
      "unavailable",
    );
    expect(judgeSuggestedFiles([])).toBe("unavailable");
  });
});

describe("suggestionDenial", () => {
  it("looks up a new mod from a viewer it has not heard from", () => {
    expect(suggestionDenial(intake(), request)).toBeNull();
  });

  it("ignores a mod already queued, looked up, dismissed or in the library", () => {
    expect(
      suggestionDenial(
        intake({ queue: [suggestion("1", { status: "rejected" })] }),
        request,
      ),
    ).toBe("known");
    expect(
      suggestionDenial(intake({ inFlight: new Set(["1"]) }), request),
    ).toBe("known");
    expect(
      suggestionDenial(
        intake({ library: new Map([["1", ModStatus.Installed]]) }),
        request,
      ),
    ).toBe("known");
  });

  it("gives each viewer one lookup per 10 minutes", () => {
    const lastByViewer = new Map([[request.viewerKey, 1000]]);
    expect(
      suggestionDenial(intake({ lastByViewer }), {
        ...request,
        now: 1000 + SUGGESTION_COOLDOWN_MS - 1,
      }),
    ).toBe("cooldown");
    expect(
      suggestionDenial(intake({ lastByViewer }), {
        ...request,
        now: 1000 + SUGGESTION_COOLDOWN_MS,
      }),
    ).toBeNull();
    expect(
      suggestionDenial(intake({ lastByViewer }), {
        ...request,
        viewerKey: "tiktok:fixture_viewer",
        now: 1000,
      }),
    ).toBeNull();
  });

  it("spaces lookups across all viewers", () => {
    expect(
      suggestionDenial(intake({ lastLookupAt: 1000 }), {
        ...request,
        now: 1000 + SUGGESTION_LOOKUP_SPACING_MS - 1,
      }),
    ).toBe("busy");
    expect(
      suggestionDenial(intake({ lastLookupAt: 1000 }), {
        ...request,
        now: 1000 + SUGGESTION_LOOKUP_SPACING_MS,
      }),
    ).toBeNull();
  });

  it("holds at most 10 open suggestions, lookups and downloads included", () => {
    const queue = Array.from({ length: 9 }, (_, index) =>
      suggestion(`q${index}`),
    );
    expect(suggestionDenial(intake({ queue }), request)).toBeNull();
    expect(
      suggestionDenial(intake({ queue, inFlight: new Set(["x"]) }), request),
    ).toBe("full");

    const downloading = [...queue, suggestion("d", { status: "approved" })];
    expect(
      suggestionDenial(
        intake({
          queue: downloading,
          library: new Map([["d", ModStatus.Downloading]]),
        }),
        request,
      ),
    ).toBe("full");
    expect(
      suggestionDenial(
        intake({
          queue: downloading,
          library: new Map([["d", ModStatus.Downloaded]]),
        }),
        request,
      ),
    ).toBeNull();
  });
});

describe("suggestionStatus", () => {
  it("follows the library once the streamer approved", () => {
    const approved: Pick<StreamSuggestion, "status"> = { status: "approved" };
    expect(suggestionStatus(approved, ModStatus.Downloading)).toBe(
      "downloading",
    );
    expect(suggestionStatus(approved, ModStatus.Paused)).toBe("downloading");
    expect(suggestionStatus(approved, ModStatus.Downloaded)).toBe("ready");
    expect(suggestionStatus(approved, ModStatus.Installed)).toBe("ready");
    expect(suggestionStatus(approved, ModStatus.FailedToDownload)).toBe(
      "failed",
    );
    expect(suggestionStatus(approved, undefined)).toBe("failed");
  });

  it("marks an automatic download unreviewed until the streamer approves it", () => {
    const auto: Pick<StreamSuggestion, "status"> = { status: "autoApproved" };
    expect(suggestionStatus(auto, ModStatus.Downloading)).toBe("downloading");
    expect(suggestionStatus(auto, ModStatus.Downloaded)).toBe("unreviewed");
    expect(suggestionStatus(auto, undefined)).toBe("failed");

    expect(approvalDecision("pending", true, true)).toBe("autoApproved");
    expect(approvalDecision("autoApproved", true, false)).toBe("approved");
    expect(approvalDecision("pending", false, false)).toBe("rejected");
    // Refused on review, it stays in the library and out of votes.
    expect(approvalDecision("autoApproved", false, false)).toBe("autoApproved");
  });

  it("marks a mod to put on once downloaded, which then waits to go on", () => {
    expect(approvalDecision("pending", true, false, true)).toBe("toApply");
    expect(approvalDecision("autoApproved", true, false, true)).toBe("toApply");
    expect(approvalDecision("pending", false, false, true)).toBe("rejected");
    expect(suggestionStatus({ status: "toApply" }, ModStatus.Downloading)).toBe(
      "downloading",
    );
    expect(suggestionStatus({ status: "toApply" }, ModStatus.Downloaded)).toBe(
      "waitingToApply",
    );
  });

  it("counts a pending mod the streamer downloaded from its page", () => {
    expect(suggestionStatus({ status: "pending" }, undefined)).toBe("pending");
    expect(suggestionStatus({ status: "pending" }, ModStatus.Downloaded)).toBe(
      "ready",
    );
    expect(suggestionStatus({ status: "rejected" }, ModStatus.Downloaded)).toBe(
      "rejected",
    );
  });

  it("clears dismissed and ended entries, never open ones", () => {
    const queue = [
      suggestion("pending"),
      suggestion("downloading", { status: "approved" }),
      suggestion("ready", { status: "approved" }),
      suggestion("failed", { status: "approved" }),
      suggestion("dismissed", { status: "rejected" }),
      suggestion("unreviewed", { status: "autoApproved" }),
      // Downloaded, waiting for its files to be chosen before it goes on.
      suggestion("toApply", { status: "toApply" }),
    ];
    const library = new Map([
      ["downloading", ModStatus.Downloading],
      ["ready", ModStatus.Downloaded],
      ["unreviewed", ModStatus.Downloaded],
      ["toApply", ModStatus.Downloaded],
    ]);
    expect(finishedSuggestionIds(queue, library)).toEqual([
      "ready",
      "failed",
      "dismissed",
    ]);
    expect(openSuggestionCount(queue, library)).toBe(2);
  });

  it("keeps a failed automatic download, which a retry would let into votes", () => {
    const entry = newSuggestion(
      catalogMod({ remoteId: "auto" }),
      "Haze",
      { by: "viewer", platform: "twitch" },
      1,
    );
    const queue = [{ ...entry, status: "autoApproved" as const }];
    const failed = new Map([["auto", ModStatus.FailedToDownload]]);
    expect(finishedSuggestionIds(queue, failed)).toEqual([]);
    expect(finishedSuggestionIds(queue, new Map())).toEqual(["auto"]);
  });
});

describe("newSuggestion", () => {
  it("keeps only an https image and caps the texts", () => {
    const made = newSuggestion(
      catalogMod({
        name: "n".repeat(500),
        thumbnailUrl: "http://images.gamebanana.com/first.jpg",
        images: ["https://images.gamebanana.com/second.jpg"],
      }),
      "Haze",
      { by: "v".repeat(500), platform: "tiktok" },
      42,
    );
    expect(made.image).toBe("https://images.gamebanana.com/second.jpg");
    expect(made.name).toHaveLength(200);
    expect(made.by).toHaveLength(100);
    expect(made).toMatchObject({
      status: "pending",
      at: 42,
      platform: "tiktok",
    });
    expect(
      newSuggestion(
        catalogMod({ thumbnailUrl: "javascript:alert(1)" }),
        "Haze",
        { by: "v", platform: "twitch" },
        0,
      ).image,
    ).toBeNull();
  });
});

const firstN = (count: number, remoteIds: readonly string[]) =>
  remoteIds.slice(0, count);
const lastOne = (count: number, remoteIds: readonly string[]) =>
  remoteIds.slice(-count);

describe("votes and ready suggestions", () => {
  it("lists approved downloads oldest first, never unreviewed ones", () => {
    const queue = [
      suggestion("new", { status: "approved", at: 2 }),
      suggestion("old", { status: "approved", at: 1 }),
      suggestion("waiting", { at: 0 }),
      suggestion("auto", { status: "autoApproved", at: 0 }),
      suggestion("toApply", { status: "toApply", at: 3 }),
    ];
    const library = new Map([
      ["new", ModStatus.Downloaded],
      ["old", ModStatus.Installed],
      ["auto", ModStatus.Downloaded],
      ["toApply", ModStatus.Downloaded],
    ]);
    expect(readySuggestionIds(queue, library)).toEqual([
      "old",
      "new",
      "toApply",
    ]);
    expect([...unreviewedSuggestionIds(queue)]).toEqual(["auto"]);
  });

  it("approves automatically one file of known size, up to 10 entries", () => {
    const file = { size: 10 * MB, isArchived: false };
    const full = Array.from({ length: MAX_OPEN_SUGGESTIONS }, (_, index) =>
      suggestion(`s${index}`, { status: "autoApproved" }),
    );
    expect(mayAutoApprove(full, [file])).toBe(true);
    expect(mayAutoApprove([...full, suggestion("extra")], [file])).toBe(false);
    expect(mayAutoApprove([], [{ size: 0, isArchived: false }])).toBe(false);
    expect(mayAutoApprove([], [file, file])).toBe(false);
    expect(mayAutoApprove([], [file, { ...file, isArchived: true }])).toBe(
      true,
    );
  });

  it("makes option 1 a suggestion among the candidates, then picks the rest", () => {
    const pick = preferSuggestion(["gone", "s2", "s1"], firstN);
    expect(pick(3, ["a", "b", "s1", "s2"])).toEqual(["s2", "a", "b"]);

    expect(
      preferSuggestion(["s2", "s1"], lastOne)(2, ["a", "s1", "s2"]),
    ).toEqual(["s1", "s2"]);
    expect(pick(2, ["a", "b", "c"])).toEqual(["a", "b"]);
    expect(preferSuggestion([], firstN)(2, ["a", "b"])).toEqual(["a", "b"]);
  });
});

const applyChecks = (
  running: boolean | null,
  nextMatchOn: boolean,
  source: string | null = "library",
) => ({
  gameRunning: async () => running,
  nextMatchOn: () => nextMatchOn,
  swappable: async (remoteIds: readonly string[]) =>
    source === null
      ? null
      : new Map(remoteIds.map((remoteId) => [remoteId, { source }])),
});

describe("suggestionApplyStep", () => {
  it("puts it on now while the game is closed", async () => {
    expect(await suggestionApplyStep("1", applyChecks(false, false))).toEqual({
      kind: "pick",
      mode: "now",
    });
  });

  it("waits when it cannot tell whether the game runs, instead of guessing", async () => {
    expect(await suggestionApplyStep("1", applyChecks(null, true))).toEqual({
      kind: "wait",
      reason: "unknown",
    });
  });

  it("waits for the game to close when skins can't change between matches", async () => {
    expect(await suggestionApplyStep("1", applyChecks(true, false))).toEqual({
      kind: "wait",
      reason: "gameRunning",
    });
  });

  it("goes on from the next match only with files a swap can read", async () => {
    expect(await suggestionApplyStep("1", applyChecks(true, true))).toEqual({
      kind: "pick",
      mode: "nextMatch",
    });
    expect(
      await suggestionApplyStep("1", applyChecks(true, true, "unavailable")),
    ).toEqual({ kind: "unavailable" });
    // A check that failed is retried, not taken as unavailable.
    expect(
      await suggestionApplyStep("1", applyChecks(true, true, null)),
    ).toEqual({
      kind: "wait",
      reason: "unknown",
    });
  });
});
