import type { StreamReadyRow } from "./readiness";

type ReadyId = StreamReadyRow["id"];
type ReadyState = StreamReadyRow["state"];

export const STREAM_PILLS = ["overlay", "chat", "obs", "game", "safe"] as const;
export type StreamPill = (typeof STREAM_PILLS)[number];

/** The numbered steps at the top of Setup. */
export const SETUP_MAIN = ["chat", "obs", "game"] as const;
export type SetupMain = (typeof SETUP_MAIN)[number];

/** What Setup folds under More options. */
export const SETUP_OPTIONS = [
  "autoVote",
  "streamDeck",
  "scenes",
  "safe",
  "links",
  "samples",
  "notes",
] as const;
export type SetupOption = (typeof SETUP_OPTIONS)[number];

export type SetupSection = SetupMain | SetupOption;

/** The section of the Setup page that holds each thing to fix. */
const STEP_SECTION = {
  overlay: "obs",
  obs: "obs",
  twitch: "chat",
  tiktok: "chat",
  socialStream: "chat",
  game: "game",
  scenes: "scenes",
  safe: "safe",
} as const satisfies Record<string, SetupSection>;
export type SetupStep = keyof typeof STEP_SECTION;

export const sectionOf = (step: SetupStep): SetupSection => STEP_SECTION[step];

export const isSetupOption = (
  section: SetupSection | null,
): section is SetupOption => SETUP_OPTIONS.some((option) => option === section);

/** The status pill and the part of Setup that fix each checklist row. */
const READY_ROW_PLACES = {
  overlay: { pill: "overlay", step: "overlay" },
  twitch: { pill: "chat", step: "twitch" },
  tiktok: { pill: "chat", step: "tiktok" },
  socialStream: { pill: "chat", step: "socialStream" },
  obs: { pill: "obs", step: "obs" },
  scenes: { pill: "obs", step: "scenes" },
  gameRunning: { pill: "game", step: "game" },
  bridge: { pill: "game", step: "game" },
  nextMatchSkins: { pill: "game", step: "game" },
  nsfw: { pill: "safe", step: "safe" },
} as const satisfies Record<ReadyId, { pill: StreamPill; step: SetupStep }>;

/** Where a pill leads when none of its rows apply, such as Stream safe while off. */
const PILL_DEFAULT_STEP = {
  overlay: "overlay",
  chat: "twitch",
  obs: "obs",
  game: "game",
  safe: "safe",
} as const satisfies Record<StreamPill, SetupStep>;

const SEVERITY = {
  ok: 0,
  info: 1,
  silent: 1,
  checking: 2,
  warn: 3,
} satisfies Record<ReadyState, number>;

const rowsOf = (rows: readonly StreamReadyRow[], pill: StreamPill) =>
  rows.filter((row) => READY_ROW_PLACES[row.id].pill === pill);

const worstRow = (rows: readonly StreamReadyRow[]): StreamReadyRow | null =>
  rows.reduce<StreamReadyRow | null>(
    (worst, row) =>
      worst === null || SEVERITY[row.state] > SEVERITY[worst.state]
        ? row
        : worst,
    null,
  );

/** The row a pill's state comes from, the first one on a tie: what the pill says is wrong. */
export const pillRow = (
  rows: readonly StreamReadyRow[],
  pill: StreamPill,
): StreamReadyRow | null => worstRow(rowsOf(rows, pill));

export const pillState = (
  rows: readonly StreamReadyRow[],
  pill: StreamPill,
): ReadyState | null => pillRow(rows, pill)?.state ?? null;

export const stepRows = (rows: readonly StreamReadyRow[], step: SetupStep) =>
  rows.filter((row) => READY_ROW_PLACES[row.id].step === step);

const setupRows = (rows: readonly StreamReadyRow[], main: SetupMain) =>
  // Connected to OBS is not on stream, and a pasted link needs no connection.
  main === "obs"
    ? stepRows(rows, "overlay")
    : rows.filter((row) => sectionOf(READY_ROW_PLACES[row.id].step) === main);

export const setupStatus = (
  rows: readonly StreamReadyRow[],
  main: SetupMain,
): "done" | "checking" | "unavailable" | "todo" => {
  const own = setupRows(rows, main);
  const states = new Set(own.map((row) => row.state));
  if (states.has("warn")) return "todo";
  if (states.has("checking")) return "checking";
  // Chat's pick can't go on there, so the step is never ready.
  if (own.some(({ id, state }) => id === "nextMatchSkins" && state === "info"))
    return "unavailable";
  return states.has("ok") ? "done" : "todo";
};

/** The Squads ready-card tone a state is drawn with. */
export const toneOf = (
  state: ReadyState,
): Exclude<ReadyState, "checking" | "silent"> | "busy" => {
  if (state === "checking") return "busy";
  return state === "silent" ? "info" : state;
};

/** Where a pill leads: to its first warning. */
export const pillStep = (
  rows: readonly StreamReadyRow[],
  pill: StreamPill,
): SetupStep => {
  const own = rowsOf(rows, pill);
  const row = own.find((entry) => entry.state === "warn") ?? own[0];
  return row ? READY_ROW_PLACES[row.id].step : PILL_DEFAULT_STEP[pill];
};

/** The step Setup opens on, or null when none is left to do. */
export const firstSetupSection = (
  rows: readonly StreamReadyRow[],
): SetupMain | null =>
  SETUP_MAIN.find((main) => setupStatus(rows, main) === "todo") ?? null;
