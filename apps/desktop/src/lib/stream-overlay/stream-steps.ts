import type { StreamReadyRow } from "./readiness";

type ReadyId = StreamReadyRow["id"];
type ReadyState = StreamReadyRow["state"];

export const STREAM_PILLS = ["overlay", "chat", "obs", "game", "safe"] as const;
export type StreamPill = (typeof STREAM_PILLS)[number];

export const SETUP_STEPS = [
  "overlay",
  "obs",
  "twitch",
  "tiktok",
  "socialStream",
  "game",
  "scenes",
  "autoVote",
  "safe",
  "notes",
] as const;
export type SetupStep = (typeof SETUP_STEPS)[number];

/** How the Setup nav lists the steps. */
export const SETUP_GROUPS = [
  { id: "onScreen", steps: ["overlay", "obs", "scenes"] },
  { id: "chat", steps: ["twitch", "tiktok", "socialStream"] },
  { id: "game", steps: ["game", "notes"] },
  { id: "votes", steps: ["autoVote", "safe"] },
] as const satisfies readonly { id: string; steps: readonly SetupStep[] }[];

/** The status pill and the Setup step that fix each checklist row. */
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

export const stepRow = (
  rows: readonly StreamReadyRow[],
  step: SetupStep,
): StreamReadyRow | null => worstRow(stepRows(rows, step));

export const stepState = (
  rows: readonly StreamReadyRow[],
  step: SetupStep,
): ReadyState | null => stepRow(rows, step)?.state ?? null;

/** The Squads ready-card tone a state is drawn with. */
export const toneOf = (
  state: ReadyState,
): Exclude<ReadyState, "checking" | "silent"> | "busy" => {
  if (state === "checking") return "busy";
  return state === "silent" ? "info" : state;
};

/** The Setup step a pill opens: where its first warning is fixed. */
export const pillStep = (
  rows: readonly StreamReadyRow[],
  pill: StreamPill,
): SetupStep => {
  const own = rowsOf(rows, pill);
  const row = own.find((entry) => entry.state === "warn") ?? own[0];
  return row ? READY_ROW_PLACES[row.id].step : PILL_DEFAULT_STEP[pill];
};

export const firstSetupStep = (rows: readonly StreamReadyRow[]): SetupStep => {
  const warned = new Set<SetupStep>(
    rows
      .filter((entry) => entry.state === "warn")
      .map((entry) => READY_ROW_PLACES[entry.id].step),
  );
  return (
    SETUP_GROUPS.flatMap((group) => group.steps).find((step) =>
      warned.has(step),
    ) ?? "overlay"
  );
};
