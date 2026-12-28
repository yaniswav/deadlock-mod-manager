// ---------------------------------------------------------------------------
// DEFAULT_LAYOUTS / DEFAULT_THEME: the v1 look, used whenever a snapshot has no
// layouts or theme. Keep in sync with DMM's copy in
// apps/desktop/src/lib/stream-overlay/layout-defaults.ts.
// x/y: the widget's top-left corner in % of the stage; scale: 0.5..2.5. These
// are the v1 rail positions measured with the demo snapshot (16:9: status on
// the left, skins and vote on the right; 9:16: one column at 1.38x so it reads
// on a phone, clear of TikTok's top bar, buttons and chat; the vote and the
// !skin popup open over the skin cards).
// shortcut: the 9:16 bounds come from memory of TikTok LIVE, not a capture;
// re-measure on a private live.
const DEFAULT_LAYOUTS = {
  horizontal: {
    rank: { x: 1.88, y: 13.89, scale: 1 },
    session: { x: 13.13, y: 13.89, scale: 1 },
    live: { x: 1.88, y: 24.81, scale: 1 },
    skin: { x: 75.21, y: 13.89, scale: 1 },
    nextSkin: { x: 75.21, y: 25.43, scale: 1 },
    vote: { x: 70.63, y: 36.97, scale: 1.2 },
    skinPopup: { x: 1.88, y: 45.19, scale: 1 },
  },
  vertical: {
    rank: { x: 3.7, y: 11, scale: 1.38 },
    session: { x: 44.1, y: 11, scale: 1.38 },
    live: { x: 3.7, y: 19.43, scale: 1.38 },
    skin: { x: 3.7, y: 35.26, scale: 1.38 },
    nextSkin: { x: 3.7, y: 44.2, scale: 1.38 },
    vote: { x: 3.7, y: 35.26, scale: 1.38 },
    skinPopup: { x: 3.7, y: 35.26, scale: 1.38 },
  },
};
const DEFAULT_THEME = {
  accent: "#e8d6a8",
  panel: "#110f0c",
  panelOpacity: 82,
  text: "#f4ede0",
  radius: 6,
  fontScale: 1,
  font: "sans",
  animations: true,
};
// keep in sync with OverlayLabelKey (types.ts). The English the page shows
// when a snapshot has no label (an older app, the editor); {name} is filled in.
const DEFAULT_LABELS = {
  rank: "Rank",
  session: "Session",
  wins: "W",
  losses: "L",
  kills: "Kills",
  deaths: "Deaths",
  assists: "Assists",
  souls: "Souls",
  teamLead: "Team lead",
  chatVote: "Chat vote",
  momentDeath: "Death",
  momentKill: "Kill",
  momentAssist: "Assist",
  momentMultiKill: "Multi-kill",
  momentMatchStart: "Match start",
  momentMatchEnd: "GG",
  doubleKill: "Double kill",
  tripleKill: "Triple kill",
  quadKill: "Quad kill",
  wearing: "Wearing",
  currentSkin: "Current skin",
  chatsPick: "Chat's pick",
  nextMatch: "Next match",
  nextInHideout: "Next in hideout",
  rankDelta: "Rank {delta}",
  inMatch: "In match",
  level: "Lv {level}",
  even: "Even",
  hiddenSkin: "Hidden skin",
  defaultLook: "Default look",
  byAuthor: "by {author}",
  keepOrSwap: "{hero}: keep or swap?",
  chatPicked: "Chat picked {skin}",
  chatKept: "Chat kept {skin}",
  nextHeroSkin: "Next {hero} skin",
  thisHero: "hero",
  closed: "Closed",
  voteHint: "Type !1 to !{max} in chat ({votes})",
  voteTie: "Tie: current skin stays",
  oneVote: "{n} vote",
  votes: "{n} votes",
  noVotes: "No votes",
  voteStep: "{index}/{total}",
  voteNext: "Next: {hero}",
  voteAllTitle: "Chat picks the skins",
  voteAllHint: "Type !{example} 2 to vote ({votes})",
};
// ---------------------------------------------------------------------------

// "tiktok" is DMM's TikTok scene: in the editor, a read-only view of 16:9 widgets
// where Set up places them on a 9:16 canvas; in OBS, its wide vote alone.
const STAGE_SIZE = {
  horizontal: [1920, 1080],
  vertical: [1080, 1920],
  tiktok: [1080, 1920],
};
const LAYOUTS = ["horizontal", "vertical"];
const WIDGET_IDS = [
  "rank",
  "session",
  "live",
  "skin",
  "nextSkin",
  "vote",
  "skinPopup",
];
const SCALE_MIN = 0.5;
const SCALE_MAX = 2.5;
const SCALE_STEP = 0.05;
const SCALE_KEYS = new Map([
  ["+", SCALE_STEP],
  ["=", SCALE_STEP],
  ["-", -SCALE_STEP],
  ["_", -SCALE_STEP],
]);
const GRID_STEP = 0.5;
const NUDGE_KEYS = new Map([
  ["ArrowLeft", [-GRID_STEP, 0]],
  ["ArrowRight", [GRID_STEP, 0]],
  ["ArrowUp", [0, -GRID_STEP]],
  ["ArrowDown", [0, GRID_STEP]],
]);
const PLACE_THROTTLE_MS = 100;
const DRAG_THRESHOLD_PX = 3;
const HEX_COLOR = /^#[0-9a-f]{6}$/i;
const FONT_STACKS = new Map([
  [
    "sans",
    {
      display:
        '"Bahnschrift", "DIN Alternate", "Segoe UI", system-ui, sans-serif',
      body: '"Segoe UI Variable Text", "Segoe UI", system-ui, -apple-system, sans-serif',
    },
  ],
  [
    "serif",
    {
      display: 'Georgia, "Iowan Old Style", "Times New Roman", serif',
      body: 'Georgia, "Iowan Old Style", "Times New Roman", serif',
    },
  ],
  [
    "mono",
    {
      display: '"Cascadia Mono", Consolas, "SF Mono", ui-monospace, monospace',
      body: '"Cascadia Mono", Consolas, "SF Mono", ui-monospace, monospace',
    },
  ],
]);
const OBS_GAMMA = 2.2;
const TICK_MS = 250;
const IMAGE_RETRY_MS = 60000;
const MAX_BACKOFF_MS = 30000;
const POPUP_MS = 8000;
const POPUP_COOLDOWN_MS = 20000;
const POPUP_LEAVE_MS = 240;
const VOTE_LINGER_MS = 15000;
const VOTE_URGENT_MS = 10000;
const MAX_VOTE_OPTIONS = 4;
const DEMO_VOTE_MS = 75000;
const DEMO_VOTE_WEIGHTS = [0.3, 0.8, 1];
const OBS_CONTROL_ADVANCED = 4;
const TWITCH_IRC_URL = "wss://irc-ws.chat.twitch.tv:443";
const TWITCH_CHANNEL = /^[a-z0-9_]{3,25}$/;
const IRC_PRIVMSG = /^(?:@(\S*) )?:([^!\s]+)!\S+ PRIVMSG #\S+ :(.*)$/;
const IRC_JOINED = /^:\S+ JOIN #/;
// TikFinity's local Event API; the host is fixed, only the port is the user's.
const TIKFINITY_URL = "ws://127.0.0.1:";
const PORT_MIN = 1024;
const PORT_MAX = 65535;
// Social Stream Ninja's relays; the path joins the session's chat channel (4).
// Hosts are fixed: only the session and the local port are the user's.
const SOCIAL_STREAM_HOSTED_URL = "wss://io.socialstream.ninja/join/";
const SOCIAL_STREAM_LOCAL_URL = "ws://127.0.0.1:";
// Social Stream Ninja joins "abc-def" as "abc_def".
const SOCIAL_STREAM_SESSION = /^[A-Za-z0-9_-]{1,80}$/;
// Keep in step with DMM's social-stream-message.ts.
const HTML_TAG = /<[^<>]*>/g;
const HTML_ENTITY = /&(#x[0-9a-f]+|#[0-9]+|[a-z]+);/gi;
const NAMED_ENTITIES = new Map([
  ["amp", "&"],
  ["lt", "<"],
  ["gt", ">"],
  ["quot", '"'],
  ["apos", "'"],
  ["nbsp", " "],
]);
const MAX_CODE_POINT = 0x10ffff;
const CHAT_APP_MIN_BACKOFF_MS = 2000;
const MAX_CHAT_CHARS = 500;
const MAX_NAME_CHARS = 100;
const VOTE_COMMAND = /^!([1-4])$/;
// "!haze 2", "!haze2" or "!lady geist 2" in a vote on several heroes.
const HERO_VOTE_COMMAND = /^!(.+?)\s*([1-4])$/;
// Chat clients append these so that a repeated "!1" passes the duplicate
// filter; they must not break a vote.
const INVISIBLE_CHARS = /[\u034F\u200B\u{E0000}]/gu;
const SCENE_PHASES = new Set(["menu", "queue", "loading", "match", "postgame"]);
// keep in sync with OverlayShowWhen: "inMatch" covers these phases.
const MATCH_PHASES = new Set(["loading", "match", "postgame"]);
// keep in sync with OverlayShowWhen: the conditions the editor marks on a widget.
const SHOW_CONDITIONS = new Set(["inMatch", "outOfMatch", "onKill", "onDeath"]);
// Which moments raise "on kill" and "on death" widgets, and for how long.
const MOMENT_EVENTS = new Map([
  ["kill", "onKill"],
  ["multiKill", "onKill"],
  ["death", "onDeath"],
]);
const EVENT_SHOW_MS = 8000;
// Moment banners: label, and the live stat a count-less test moment reads.
const MOMENTS = new Map([
  ["death", { label: "momentDeath", stat: "deaths" }],
  ["kill", { label: "momentKill", stat: "kills" }],
  ["assist", { label: "momentAssist", stat: "assists" }],
  ["multiKill", { label: "momentMultiKill", stat: null }],
  ["matchStart", { label: "momentMatchStart", stat: null }],
  ["matchEnd", { label: "momentMatchEnd", stat: null }],
]);
const MULTI_KILL_NAMES = new Map([
  [2, "doubleKill"],
  [3, "tripleKill"],
  [4, "quadKill"],
]);
// keep in sync with VOTE_RECOVERY_MS: how long the app takes a restored vote's result.
const VOTE_RETRY_MS = 3000;
const VOTE_RETRY_FOR_MS = 180000;

const params = new URLSearchParams(window.location.search);
const token = params.get("t") ?? "";
// The DMM editor: demo content, placed and themed by the parent frame only.
const editMode = params.get("edit") === "1";
const demo = editMode || params.get("demo") === "1";
const scenesAllowed = params.get("scenes") === "1";
// DMM's animated background: no widgets, no feed, so it never counts votes.
const backdrop = !editMode && params.get("backdrop") === "1";
// One Browser Source per widget: only that widget, at the top-left, fit to the width.
const soloWidget =
  !editMode && WIDGET_IDS.includes(params.get("widget"))
    ? params.get("widget")
    : null;
let layout = params.get("layout") === "vertical" ? "vertical" : "horizontal";
// The TikTok scene's own vote source: as wide as the strip below the game.
if (soloWidget === "vote" && params.get("layout") === "tiktok")
  layout = "tiktok";

const stage = byId("stage");
const ui = collectUi();

let layouts = sanitizeLayouts(null);
let theme = sanitizeTheme(null);
let labels = DEFAULT_LABELS;
let appliedTheme = "";
let stageScale = 1;
let editFlags = null;
let editShow = null;
let selected = null;
let drag = null;
const placeQueue = { widget: null, timer: 0, sentAt: 0 };
let snapshot = null;
let publishFrame = applyFrame;
let voteSession = null;
const postedVoteIds = new Set();
// Test events from the app: sample content shown over the real frame until
// `until`. Each one-shot (the popup) fires once per test id, so a replayed
// frame never repeats it.
const TEST_VOTE_PREFIX = "test-";
const MATCH_TESTS = new Set(["match", "kill", "assist", "death"]);
const TEST_WIDGETS = new Map([
  ["vote", new Set(["vote"])],
  ["skin", new Set(["skin", "skinPopup"])],
]);
const firedTests = new Set();
let lastReal = null;
let testUntil = 0;
let lastPhase = null;
let warnedControlLevel = false;
let popupShownAt = Number.NEGATIVE_INFINITY;
let popupHideAt = 0;
// The popup shows chat's pick once per pick id; the snapshot keeps it all match.
const shownChatPicks = new Set();
let popupHoldsChatPick = false;
// The banner animates once per moment id, so a replayed frame never restarts it.
let shownMomentId = null;
// Until when widgets set to show on a kill or a death stay up.
const eventShownUntil = { onKill: 0, onDeath: 0 };
let eventMomentId = null;
let eventsAttempts = 0;
// Covers EventSource's own reconnect; a new connection gets the current frame
// at once, which clears it.
const FEED_GRACE_MS = 8000;
let feedStaleTimer = null;
// Chat sockets; target is the Twitch channel, the TikFinity port or the
// Social Stream Ninja URL.
const chat = { target: null, socket: null, attempts: 0, retryTimer: 0 };
const tiktok = { target: null, socket: null, attempts: 0, retryTimer: 0 };
const socialStream = { target: null, socket: null, attempts: 0, retryTimer: 0 };

function byId(id) {
  const element = document.getElementById(id);
  if (element === null) throw new Error(`Overlay markup is missing #${id}`);
  return element;
}

function field(root, name) {
  const element = root.querySelector(`[data-field="${name}"]`);
  if (element === null) throw new Error(`Overlay markup is missing ${name}`);
  return element;
}

function skinCard(id) {
  const root = byId(id);
  root.append(byId("skin-card").content.cloneNode(true));
  return {
    root,
    image: field(root, "image"),
    label: field(root, "label"),
    name: field(root, "name"),
    author: field(root, "author"),
  };
}

function voteRow(index) {
  const root = byId(`vote-option-${index}`);
  return {
    root,
    image: field(root, "image"),
    label: field(root, "label"),
    count: field(root, "count"),
    fill: field(root, "fill"),
  };
}

function slot(id) {
  const element = stage.querySelector(`.slot[data-widget="${id}"]`);
  if (element === null) throw new Error(`Overlay markup is missing slot ${id}`);
  return element;
}

function collectUi() {
  return {
    slots: new Map(WIDGET_IDS.map((id) => [id, slot(id)])),
    rank: byId("rank"),
    rankArt: byId("rank-art"),
    rankLabel: byId("rank-label"),
    session: byId("session"),
    sessionTime: byId("session-time"),
    sessionWins: byId("session-wins"),
    sessionLosses: byId("session-losses"),
    sessionDelta: byId("session-delta"),
    live: byId("live"),
    liveHero: byId("live-hero"),
    liveLevel: byId("live-level"),
    liveClock: byId("live-clock"),
    liveKills: byId("live-kills"),
    liveDeaths: byId("live-deaths"),
    liveAssists: byId("live-assists"),
    liveSouls: byId("live-souls"),
    liveLeadRow: byId("live-lead-row"),
    liveLead: byId("live-lead"),
    liveMoment: byId("live-moment"),
    liveMomentLabel: byId("live-moment-label"),
    liveMomentCount: byId("live-moment-count"),
    skin: skinCard("skin"),
    nextSkin: skinCard("next-skin"),
    popup: skinCard("popup"),
    vote: byId("vote"),
    voteTitle: byId("vote-title"),
    voteClock: byId("vote-clock"),
    voteStep: byId("vote-step"),
    ...voteHintLines(byId("vote-hint")),
    voteRows: [0, 1, 2, 3].map(voteRow),
    voteOptions: byId("vote-options"),
    voteHeroes: byId("vote-heroes"),
  };
}

// The tie rule and the queue's next hero get their own lines, so a wrapping
// hint never clips them.
function voteHintLines(hint) {
  const voteHint = document.createElement("span");
  const voteTie = document.createElement("span");
  const voteNext = document.createElement("span");
  hint.replaceChildren(voteHint, voteTie, voteNext);
  return { voteHint, voteTie, voteNext };
}

function setText(element, text) {
  if (element.textContent !== text) element.textContent = text;
}

function setOptionalText(element, text) {
  element.hidden = text === null;
  if (text !== null) setText(element, text);
}

function imageSource(url) {
  try {
    const parsed = new URL(url);
    const isImageData =
      parsed.protocol === "data:" && parsed.pathname.startsWith("image/");
    return parsed.protocol === "https:" || isImageData ? parsed.href : "";
  } catch {
    return "";
  }
}

function wireImage(img) {
  img.referrerPolicy = "no-referrer";
  img.addEventListener("load", () => {
    img.hidden = false;
  });
  img.addEventListener("error", () => {
    img.hidden = true;
    const { src } = img.dataset;
    window.setTimeout(() => {
      if (src && img.isConnected && img.dataset.src === src) img.src = src;
    }, IMAGE_RETRY_MS);
  });
}

// Only a changed source resets the image, so that frequent snapshots never
// reload or flicker it.
function setImage(img, url) {
  const src = imageSource(url);
  if (img.dataset.src === src) return;
  img.dataset.src = src;
  img.hidden = true;
  if (src === "") img.removeAttribute("src");
  else img.src = src;
}

function formatCount(value) {
  return Number.isFinite(value) ? String(value) : "–";
}

function formatSouls(value) {
  if (!Number.isFinite(value)) return "–";
  return value >= 1000 ? `${(value / 1000).toFixed(1)}k` : String(value);
}

function formatClock(totalSeconds) {
  const seconds = Math.max(0, Math.floor(totalSeconds));
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;
}

function formatDuration(ms) {
  const minutes = Math.max(0, Math.floor(ms / 60000));
  const hours = Math.floor(minutes / 60);
  if (hours === 0) return `${minutes}m`;
  return `${hours}h ${String(minutes % 60).padStart(2, "0")}m`;
}

function formatSigned(value) {
  if (value > 0) return `+${value}`;
  if (value < 0) return `−${Math.abs(value)}`;
  return "±0";
}

function trend(value) {
  if (value > 0) return "up";
  if (value < 0) return "down";
  return "flat";
}

function isVote(vote) {
  return (
    vote !== null &&
    vote !== undefined &&
    Array.isArray(vote.options) &&
    Number.isFinite(vote.endsAt)
  );
}

// Realm-independent: editor messages are structured clones.
function isRecord(value) {
  return Object.prototype.toString.call(value) === "[object Object]";
}

function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

function numberIn(value, min, max, fallback) {
  return Number.isFinite(value) ? clamp(value, min, max) : fallback;
}

function colorOr(value, fallback) {
  const color = String(value);
  return HEX_COLOR.test(color) ? color : fallback;
}

function flagOf(widget) {
  return widget === "skinPopup" ? "chatSkin" : widget;
}

function sanitizePlacement(value, fallback) {
  if (!isRecord(value)) return { ...fallback };
  const { x, y, scale } = value;
  if (![x, y, scale].every(Number.isFinite)) return { ...fallback };
  return {
    x: clamp(x, 0, 100),
    y: clamp(y, 0, 100),
    scale: clamp(scale, SCALE_MIN, SCALE_MAX),
  };
}

// Always fresh objects, so that the editor can move a widget in place.
function sanitizeLayouts(value) {
  return Object.fromEntries(
    LAYOUTS.map((name) => {
      const given = isRecord(value) && isRecord(value[name]) ? value[name] : {};
      const placements = WIDGET_IDS.map((id) => [
        id,
        sanitizePlacement(given[id], DEFAULT_LAYOUTS[name][id]),
      ]);
      return [name, Object.fromEntries(placements)];
    }),
  );
}

function sanitizeTheme(value) {
  const given = isRecord(value) ? value : {};
  return {
    accent: colorOr(given.accent, DEFAULT_THEME.accent),
    panel: colorOr(given.panel, DEFAULT_THEME.panel),
    panelOpacity: numberIn(
      given.panelOpacity,
      0,
      100,
      DEFAULT_THEME.panelOpacity,
    ),
    text: colorOr(given.text, DEFAULT_THEME.text),
    radius: numberIn(given.radius, 0, 24, DEFAULT_THEME.radius),
    fontScale: numberIn(given.fontScale, 0.8, 1.4, DEFAULT_THEME.fontScale),
    font: FONT_STACKS.has(given.font) ? given.font : DEFAULT_THEME.font,
    animations: [true, false].includes(given.animations)
      ? given.animations
      : DEFAULT_THEME.animations,
  };
}

function sanitizeLabels(value) {
  const given = isRecord(value) ? value : {};
  return Object.fromEntries(
    Object.entries(DEFAULT_LABELS).map(([key, english]) => {
      const text = given[key];
      return [key, isText(text) && text.trim() ? text : english];
    }),
  );
}

function label(key, values = {}) {
  return labels[key].replace(/\{(\w+)\}/g, (token, name) =>
    Object.prototype.hasOwnProperty.call(values, name)
      ? String(values[name])
      : token,
  );
}

function renderLabels() {
  for (const element of document.querySelectorAll("[data-label]")) {
    setText(element, label(element.dataset.label));
  }
}

function rgb(hex) {
  return [1, 3, 5].map((start) =>
    Number.parseInt(hex.slice(start, start + 2), 16),
  );
}

// OBS blends browser sources in linear light, where a dark panel lets about
// twice as much of a bright backdrop through as the same alpha does in a
// browser; this alpha looks in OBS like the chosen one in DMM's preview.
// shortcut: exact for dark panels only, a light panel comes out more opaque
// than chosen; derive it from the panel color if light themes matter.
function shownOpacity(percent) {
  const alpha = percent / 100;
  return window.obsstudio ? 1 - (1 - alpha) ** OBS_GAMMA : alpha;
}

// WCAG relative luminance and contrast ratio of [r, g, b] colors.
function luminance(color) {
  const [r, g, b] = color.map((channel) => {
    const c = channel / 255;
    return c <= 0.039_28 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contrast(a, b) {
  const [light, dark] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (light + 0.05) / (dark + 0.05);
}

// The accent as text: moved toward the text color until it reads on the panel.
function readableAccent(accent, text, panel) {
  for (let step = 0; step <= 10; step += 1) {
    const mixed = accent.map((channel, index) =>
      Math.round(channel + (text[index] - channel) * (step / 10)),
    );
    if (contrast(mixed, panel) >= 4.5) return mixed;
  }
  return text;
}

// Only validated values reach CSS: hex colors, clamped numbers, known fonts.
const ON_ACCENT_DARK = [27, 23, 15];
const ON_ACCENT_LIGHT = [248, 244, 236];

function applyTheme() {
  const key = JSON.stringify(theme);
  if (key === appliedTheme) return;
  appliedTheme = key;
  const accent = rgb(theme.accent);
  const fonts = FONT_STACKS.get(theme.font);
  const opacity = shownOpacity(theme.panelOpacity).toFixed(3);
  const root = document.documentElement;
  const vars = [
    ["--accent-rgb", accent.join(", ")],
    [
      "--accent-text-rgb",
      readableAccent(accent, rgb(theme.text), rgb(theme.panel)).join(", "),
    ],
    ["--text-rgb", rgb(theme.text).join(", ")],
    ["--panel", `rgba(${rgb(theme.panel).join(", ")}, ${opacity})`],
    ["--panel-solid", theme.panel],
    [
      "--on-accent",
      contrast(accent, ON_ACCENT_DARK) >= contrast(accent, ON_ACCENT_LIGHT)
        ? "#1b170f"
        : "#f8f4ec",
    ],
    ["--radius", `${theme.radius}px`],
    ["--font-scale", String(theme.fontScale)],
    ["--display", fonts.display],
    ["--body", fonts.body],
  ];
  for (const [name, value] of vars) root.style.setProperty(name, value);
  root.dataset.animations = theme.animations ? "on" : "off";
}

// Each widget sits at its own place; a solo widget stays at the stage's
// top-left, unscaled, and fitStage zooms the stage onto it.
function placeWidgets() {
  for (const [id, element] of ui.slots) {
    if (soloWidget !== null) {
      element.hidden = id !== soloWidget;
      continue;
    }
    const placement = layouts[layout][id];
    const preview = layout === "tiktok";
    // The TikTok view shows only what the scene shows.
    element.classList.toggle(
      "is-gone",
      preview && (!placement || editFlags?.[flagOf(id)] !== true),
    );
    if (!placement) continue;
    const { x, y, scale } = placement;
    element.style.left = `${x}%`;
    element.style.top = `${y}%`;
    element.style.transform = `scale(${scale})`;
    if (!editMode) continue;
    element.classList.toggle(
      "is-off",
      !preview && editFlags !== null && editFlags[flagOf(id)] !== true,
    );
    element.classList.toggle("is-selected", !preview && id === selected);
    const when = preview ? null : editShow?.[id];
    element.dataset.when = SHOW_CONDITIONS.has(when) ? when : "";
  }
}

// The editor shows every widget, whatever its flag.
function flagOn(flag) {
  return editMode || snapshot?.widgets[flag] === true;
}

// A widget page only runs the chat logic of its own widget, so that one vote
// is never counted and posted by several Browser Sources.
function wants(widget) {
  return soloWidget === null || soloWidget === widget;
}

function widgetData(key) {
  if (snapshot === null || !flagOn(key)) return null;
  return snapshot[key] ?? null;
}

function parseJson(data) {
  try {
    return JSON.parse(data);
  } catch {
    return null;
  }
}

function parseSnapshot(data) {
  const value = parseJson(data);
  return value?.v === 1 && value.widgets && value.scenes ? value : null;
}

function activeTest(next) {
  const test = next?.test;
  if (demo || editMode || !isRecord(test) || !test.id) return null;
  return Number.isFinite(test.until) && Date.now() < test.until
    ? { ...test, id: String(test.id) }
    : null;
}

// The sample covers only what the test is about; scenes still follow the real phase.
function withTest(next) {
  const test = activeTest(next);
  testUntil = test === null ? 0 : test.until;
  if (test === null) return next;
  const sample = demoSnapshot(Date.now());
  const shown = { ...next };
  if (MATCH_TESTS.has(test.kind)) {
    const live = { ...sample.live };
    if (test.kind === "kill") live.kills += 1;
    if (test.kind === "assist") live.assists += 1;
    if (test.kind === "death") live.deaths += 1;
    shown.live = live;
    shown.skin = next.skin ?? sample.skin;
    shown.nextSkin = next.nextSkin ?? sample.nextSkin;
  }
  if (test.kind === "vote" && next.vote == null) {
    shown.vote = {
      ...sample.vote,
      id: `${TEST_VOTE_PREFIX}${test.id}`,
      endsAt: test.until,
    };
  }
  if (test.kind === "skin") shown.skin = next.skin ?? sample.skin;
  return shown;
}

function isTestVote(session) {
  return session !== null && String(session.id).startsWith(TEST_VOTE_PREFIX);
}

// Sample chat for a test vote; the page never posts its result.
function testChatter() {
  if (!isTestVote(voteSession) || Math.random() > 0.3) return;
  const roll = Math.random();
  const option = DEMO_VOTE_WEIGHTS.findIndex((weight) => roll < weight);
  castVote(`viewer${Math.floor(Math.random() * 60)}`, option);
}

function applySnapshot(next) {
  lastReal = next;
  if (next === null) testUntil = 0;
  const shown = next === null ? null : withTest(next);
  snapshot = shown;
  if (shown !== null) {
    labels = sanitizeLabels(shown.labels);
    if (wants("vote")) {
      syncVoteSession(shown.vote);
      syncVoteCounts(shown.voteCounts);
    }
    syncScene(next);
    if (!editMode) {
      layouts = sanitizeLayouts(next.layouts);
      theme = sanitizeTheme(next.theme);
      applyTheme();
      placeWidgets();
      document.body.dataset.bdMotion = sanitizeBackdrop(next.backdrop).motion;
    }
  }
  syncChat();
  renderWidgets();
  showChatPick();
  const test = activeTest(next);
  if (test?.kind === "skin" && !firedTests.has(test.id)) {
    firedTests.add(test.id);
    popupShownAt = Number.NEGATIVE_INFINITY;
    showSkinPopup();
  }
}

// A new kill or death moment keeps "on kill" or "on death" widgets up for EVENT_SHOW_MS from when it happened.
function noteEventMoment() {
  const moment = snapshot?.moment;
  if (!isRecord(moment) || moment.id === eventMomentId) return;
  eventMomentId = moment.id;
  const when = MOMENT_EVENTS.get(moment.kind);
  if (when === undefined || !Number.isFinite(moment.until)) return;
  eventShownUntil[when] = moment.until - MOMENT_MS + EVENT_SHOW_MS;
}

// A widget's show condition; the editor shows every widget, and a match test counts as a match.
function shownInPhase(id) {
  if (editMode || snapshot === null) return true;
  const when = isRecord(snapshot.show) ? snapshot.show[id] : undefined;
  if (when === "onKill" || when === "onDeath") {
    return Date.now() < eventShownUntil[when];
  }
  if (when !== "inMatch" && when !== "outOfMatch") return true;
  const test = activeTest(lastReal)?.kind;
  // A vote or skin test shows its own widget whatever the phase.
  if (TEST_WIDGETS.get(test)?.has(id)) return true;
  const inMatch = MATCH_PHASES.has(snapshot.phase) || MATCH_TESTS.has(test);
  return inMatch === (when === "inMatch");
}

function renderShown() {
  for (const [id, element] of ui.slots) {
    element.classList.toggle("is-phase-off", !shownInPhase(id));
  }
}

function renderWidgets() {
  noteEventMoment();
  renderShown();
  renderLabels();
  renderRank(widgetData("rank"));
  renderSession(widgetData("session"));
  renderLive(widgetData("live"));
  renderSkin(ui.skin, widgetData("skin"), label("wearing"));
  renderNextSkin(widgetData("nextSkin"));
  renderVote();
  if (editMode) renderSkin(ui.popup, popupSkin(), label("currentSkin"));
  else if (popupSkin() === null && !popupHoldsChatPick) hidePopup();
}

function renderRank(rank) {
  ui.rank.hidden = rank === null;
  if (rank === null) return;
  setText(ui.rankLabel, String(rank.label));
  setImage(ui.rankArt, rank.image);
}

function renderSession(session) {
  ui.session.hidden = session === null;
  if (session === null) return;
  setText(ui.sessionWins, formatCount(session.wins));
  setText(ui.sessionLosses, formatCount(session.losses));
  const delta = session.rankDelta;
  setOptionalText(
    ui.sessionDelta,
    Number.isFinite(delta)
      ? label("rankDelta", { delta: formatSigned(delta) })
      : null,
  );
  ui.sessionDelta.dataset.trend = trend(delta);
  renderSessionTime();
}

function renderSessionTime() {
  const since = snapshot?.session?.since;
  setText(
    ui.sessionTime,
    Number.isFinite(since) ? formatDuration(Date.now() - since) : "",
  );
}

function renderLive(live) {
  ui.live.hidden = live === null;
  if (live === null) return;
  setText(ui.liveHero, String(live.heroName ?? label("inMatch")));
  setOptionalText(
    ui.liveLevel,
    Number.isFinite(live.level) ? label("level", { level: live.level }) : null,
  );
  setOptionalText(
    ui.liveClock,
    Number.isFinite(live.clockSeconds) ? formatClock(live.clockSeconds) : null,
  );
  setText(ui.liveKills, formatCount(live.kills));
  setText(ui.liveDeaths, formatCount(live.deaths));
  setText(ui.liveAssists, formatCount(live.assists));
  setText(ui.liveSouls, formatSouls(live.souls));
  const hasTeamSouls =
    Number.isFinite(live.teamSouls) && Number.isFinite(live.enemySouls);
  renderSoulLead(hasTeamSouls ? live.teamSouls - live.enemySouls : null);
  renderMoment(live);
}

// keep in sync with MOMENT_MS (use-stream-moment.ts) and the .moment animation
const MOMENT_MS = 4500;

function activeMoment() {
  const moment = snapshot?.moment;
  if (!isRecord(moment) || !MOMENTS.has(moment.kind)) return null;
  return Number.isFinite(moment.until) && Date.now() < moment.until
    ? moment
    : null;
}

function momentText(moment, live) {
  const { label: key, stat } = MOMENTS.get(moment.kind);
  // The KDA row's number, which keeps up when the top bar catches up mid-banner.
  const count = stat && Number.isFinite(live[stat]) ? live[stat] : moment.count;
  if (moment.kind === "multiKill") {
    const name = MULTI_KILL_NAMES.get(count);
    return name ? [label(name), null] : [label(key), count];
  }
  return [label(key), stat && Number.isFinite(count) ? count : null];
}

function renderMoment(live) {
  const moment = live === null ? null : activeMoment();
  ui.liveMoment.hidden = moment === null;
  ui.liveMoment.parentElement.classList.toggle("has-moment", moment !== null);
  // Above a !skin popup placed over the live widget.
  ui.slots.get("live").classList.toggle("has-moment", moment !== null);
  ui.live.dataset.moment = moment?.kind ?? "";
  if (moment === null) return;
  const [text, count] = momentText(moment, live);
  setText(ui.liveMomentLabel, text);
  setOptionalText(
    ui.liveMomentCount,
    count === null ? null : formatCount(count),
  );
  if (moment.id === shownMomentId) return;
  shownMomentId = moment.id;
  // Reading layout restarts the animation for a moment that replaces another.
  ui.liveMoment.style.animation = "none";
  void ui.liveMoment.offsetWidth;
  ui.liveMoment.style.animation = "";
  // The frame can arrive late; start the animation where the moment's clock is.
  const late = MOMENT_MS - (moment.until - Date.now());
  ui.liveMoment.style.animationDelay = `${-Math.max(0, late)}ms`;
}

function renderSoulLead(lead) {
  ui.liveLeadRow.hidden = !Number.isFinite(lead);
  if (!Number.isFinite(lead)) return;
  const sign = lead > 0 ? "+" : "−";
  setText(
    ui.liveLead,
    lead === 0 ? label("even") : `${sign}${formatSouls(Math.abs(lead))}`,
  );
  ui.liveLead.dataset.trend = trend(lead);
}

function fillSkinCard(card, skin, title) {
  const heroName = skin.heroName ? `: ${skin.heroName}` : "";
  setText(card.label, `${title}${heroName}`);
  setText(
    card.name,
    skin.nsfw ? label("hiddenSkin") : String(skin.name ?? label("defaultLook")),
  );
  setOptionalText(
    card.author,
    !skin.nsfw && skin.author
      ? label("byAuthor", { author: skin.author })
      : null,
  );
  setImage(card.image, skin.nsfw ? null : skin.image);
}

function renderSkin(card, skin, title) {
  card.root.hidden = skin === null;
  if (skin !== null) fillSkinCard(card, skin, title);
}

function renderNextSkin(skin) {
  const title = label(
    skin?.timing === "hideout" ? "nextInHideout" : "nextMatch",
  );
  renderSkin(ui.nextSkin, skin, title);
}

function popupSkin() {
  return flagOn("chatSkin") ? (snapshot?.skin ?? null) : null;
}

// In the default 9:16 layout the vote opens at the popup's place, above it.
function voteCoversPopup() {
  if (layout !== "vertical" || soloWidget !== null || ui.vote.hidden)
    return false;
  const { vote, skinPopup } = layouts.vertical;
  return (
    vote.x === skinPopup.x &&
    vote.y === skinPopup.y &&
    !ui.slots.get("vote").classList.contains("is-phase-off")
  );
}

function showSkinPopup() {
  if (voteCoversPopup()) return;
  const skin = popupSkin();
  const now = Date.now();
  if (skin === null || now - popupShownAt < POPUP_COOLDOWN_MS) return;
  openPopup(skin, label("currentSkin"), false);
}

function openPopup(skin, title, chatPick) {
  const now = Date.now();
  popupShownAt = now;
  popupHideAt = now + POPUP_MS;
  popupHoldsChatPick = chatPick;
  fillSkinCard(ui.popup, skin, title);
  ui.popup.root.classList.remove("is-leaving");
  ui.popup.root.hidden = false;
}

// Bypasses the !skin cooldown: the app sends a pick once per vote.
function showChatPick() {
  const pick = snapshot?.chatPick;
  if (editMode || !flagOn("chatSkin") || !isRecord(pick) || pick.nsfw) return;
  const id = String(pick.id);
  // Not marked as shown: renderVote asks again once the vote is gone.
  if (shownChatPicks.has(id) || voteCoversPopup()) return;
  shownChatPicks.add(id);
  openPopup(pick, label("chatsPick"), true);
}

function hidePopup() {
  const root = ui.popup.root;
  popupHoldsChatPick = false;
  if (root.hidden || root.classList.contains("is-leaving")) return;
  root.classList.add("is-leaving");
  window.setTimeout(() => {
    if (!root.classList.contains("is-leaving")) return;
    root.classList.remove("is-leaving");
    root.hidden = true;
  }, POPUP_LEAVE_MS);
}

function tallies(session) {
  const counts = Array.from({ length: session.optionCount }, () => 0);
  for (const option of session.ballots.values()) counts[option] += 1;
  return counts;
}

// What stream sees: after a reload the app's count is the fuller one, and the
// one it decides by. Posts keep to this page's own ballots.
function shownTallies(part) {
  const own = tallies(part);
  const total = (counts) => counts.reduce((sum, count) => sum + count, 0);
  return part.counted && total(part.counted) > total(own) ? part.counted : own;
}

// Keep in step with DMM's vote-tallies.ts: a tie keeps the current skin.
function leadingOption(counts, champion) {
  const most = Math.max(...counts);
  const first = counts.indexOf(most);
  return champion && counts.lastIndexOf(most) !== first ? 0 : first;
}

// Who is in front while chat votes, ties included, then the winner; -1 for none.
function voteStanding(counts, champion, open) {
  const most = Math.max(...counts);
  const winner = open || most === 0 ? -1 : leadingOption(counts, champion);
  return {
    leads: counts.map((count, index) =>
      open ? most > 0 && count === most : index === winner,
    ),
    winner,
    // The current skin's crown; beside another winner it would read as the winner's.
    crown: champion && winner <= 0 ? 0 : -1,
  };
}

// The app's Undo (8 s) republishes a cancelled vote under the same id. So does
// an app that restarts mid-vote.
const WITHDRAWN_VOTE_KEEP_MS = 10_000;
let withdrawnVote = null;

// A vote that vanishes before it ends was cancelled. One that vanishes after
// its end still reports, because the app may drop it as the timer fires, and
// stays drawn until the linger runs out: the app closes it on this page's own
// result.
function syncVoteSession(vote) {
  const nextId = isVote(vote) ? vote.id : null;
  if (voteSession !== null && voteSession.id !== nextId) {
    finishVoteIfDue();
    const now = Date.now();
    if (nextId === null && now < voteSession.endsAt) {
      withdrawnVote = {
        session: voteSession,
        until: Math.max(voteSession.endsAt, now + WITHDRAWN_VOTE_KEEP_MS),
      };
    }
    if (nextId !== null || now < voteSession.endsAt) voteSession = null;
  }
  if (nextId === null) return;
  if (voteSession === null) {
    const kept = withdrawnVote;
    withdrawnVote = null;
    voteSession =
      kept !== null && kept.session.id === nextId && Date.now() < kept.until
        ? kept.session
        : {
            id: nextId,
            endsAt: vote.endsAt,
            optionCount: Math.min(vote.options.length, MAX_VOTE_OPTIONS),
            ballots: new Map(),
            heroes: voteHeroesOf(vote.heroes),
            finished: false,
          };
  }
  voteSession.endsAt = vote.endsAt;
  voteSession.heroName = vote.heroName;
  voteSession.options = vote.options;
  voteSession.champion = vote.champion === true;
  voteSession.step = vote.step;
}

// The app closes the vote before its last count reaches this page, so the drawn
// session takes it even then.
function syncVoteCounts(counts) {
  if (voteSession === null) return;
  for (const part of countedParts(voteSession)) {
    part.counted = countedOf(counts?.[part.id]?.tallies, part.optionCount);
  }
}

// Each hero of a vote on several heroes counts on its own, under its own id.
function voteHeroesOf(value) {
  if (!Array.isArray(value)) return null;
  const heroes = value
    .filter(
      (hero) =>
        isRecord(hero) &&
        isText(hero.id) &&
        isText(hero.command) &&
        Array.isArray(hero.options),
    )
    .map((hero) => ({
      id: hero.id,
      heroName: isText(hero.heroName) ? hero.heroName : hero.command,
      command: hero.command,
      options: hero.options,
      champion: hero.champion === true,
      optionCount: Math.min(hero.options.length, MAX_VOTE_OPTIONS),
      ballots: new Map(),
    }));
  return heroes.length > 1 ? heroes : null;
}

function countedOf(value, optionCount) {
  return Array.isArray(value) &&
    value.length === optionCount &&
    value.every((count) => Number.isInteger(count) && count >= 0)
    ? value
    : null;
}

// What a chat line votes for in a vote on several heroes, by the hero's command.
function parseHeroVote(command, commands) {
  const match = HERO_VOTE_COMMAND.exec(command);
  if (match === null) return null;
  const hero = match[1].replace(/[^a-z0-9]/g, "");
  return commands.includes(hero)
    ? { command: hero, option: Number(match[2]) - 1 }
    : null;
}

// The single vote, or each hero of a vote on several heroes.
function countedParts(session) {
  return session.heroes ?? [session];
}

// A plain "!2" counts in a single vote only; a vote on several heroes needs the hero.
function votePart(session, command) {
  if (session.heroes === null) return command === null ? session : null;
  return session.heroes.find((hero) => hero.command === command) ?? null;
}

function castVote(user, option, command = null) {
  const session = voteSession;
  if (session === null || !flagOn("vote")) return;
  if (session.finished || Date.now() >= session.endsAt) return;
  const part = votePart(session, command);
  if (part === null || option >= part.optionCount) return;
  part.ballots.set(user, option);
  renderVote();
  queueVoteProgress();
}

// The app shows the count while chat votes; once a second is plenty.
const PROGRESS_EVERY_MS = 1000;
let progressTimer = 0;

function queueVoteProgress() {
  if (demo || progressTimer || isTestVote(voteSession)) return;
  progressTimer = window.setTimeout(() => {
    progressTimer = 0;
    const session = voteSession;
    if (session === null || session.finished) return;
    for (const part of countedParts(session)) {
      const counts = tallies(part);
      const key = counts.join(",");
      if (part.progressPosted === key) continue;
      part.progressPosted = key;
      postVote(part.id, leadingOption(counts, part.champion), counts, true);
    }
  }, PROGRESS_EVERY_MS);
}

function finishVoteIfDue() {
  const session = voteSession;
  if (session === null || session.finished || Date.now() < session.endsAt) {
    return;
  }
  session.finished = true;
  if (demo || isTestVote(session)) return;
  // Nothing posts for a hero without votes, so an empty page never beats a
  // counting one; the app closes that hero when the vote times out.
  for (const part of countedParts(session)) {
    const counts = tallies(part);
    if (counts.every((count) => count === 0)) continue;
    if (postedVoteIds.has(part.id)) continue;
    postedVoteIds.add(part.id);
    postVote(part.id, leadingOption(counts, part.champion), counts);
  }
}

// A final result retries on network errors and 5xx; a progress post is replaced by the next.
async function postVote(voteId, option, counts, partial = false) {
  const giveUpAt = Date.now() + VOTE_RETRY_FOR_MS;
  for (;;) {
    let status = 0;
    try {
      const response = await fetch("/api/vote", {
        method: "POST",
        headers: {
          "content-type": "application/json",
          "x-overlay-token": token,
        },
        body: JSON.stringify({ voteId, option, tallies: counts, partial }),
      });
      status = response.status;
      if (!response.ok) {
        console.warn(`[overlay] Vote result rejected (${status})`);
      }
    } catch (error) {
      console.warn("[overlay] Could not send the vote result", error);
    }
    if (status !== 0 && status < 500) return;
    if (partial || Date.now() + VOTE_RETRY_MS > giveUpAt) return;
    await new Promise((resolve) => window.setTimeout(resolve, VOTE_RETRY_MS));
  }
}

// Drawn from the session, not the snapshot, which loses the vote as soon as
// the app closes it.
function renderVote() {
  const session = voteSession;
  const now = Date.now();
  const visible =
    session !== null &&
    flagOn("vote") &&
    (editMode || now < session.endsAt + VOTE_LINGER_MS);
  const closed = !visible && !ui.vote.hidden;
  ui.vote.hidden = !visible;
  if (closed) showChatPick();
  if (!visible) return;

  const open = now < session.endsAt;
  ui.voteOptions.hidden = session.heroes !== null;
  ui.voteHeroes.hidden = session.heroes === null;
  if (session.heroes !== null) {
    renderHeroVotes(session, open);
    return;
  }
  delete ui.vote.dataset.trim;
  const counts = shownTallies(session);
  const total = counts.reduce((sum, count) => sum + count, 0);
  const standing = voteStanding(counts, session.champion, open);
  setText(ui.voteTitle, voteTitle(session, standing.winner));
  ui.voteRows.forEach((row, index) => {
    const option = index < session.optionCount ? session.options[index] : null;
    renderVoteRow(row, option, index, counts[index] ?? 0, total, standing);
  });
  renderVoteClock(session, open, now);
  ui.vote.classList.toggle("is-decided", standing.winner !== -1);
  setText(ui.voteHint, voteHint(open, total, session.optionCount));
  setText(ui.voteTie, open && session.champion ? label("voteTie") : "");
  const queue = voteQueueLines(session.step);
  setText(ui.voteStep, queue.step);
  setText(ui.voteNext, queue.next);
  fitVote();
}

function renderVoteClock(session, open, now) {
  setText(
    ui.voteClock,
    open
      ? formatClock(Math.ceil((session.endsAt - now) / 1000))
      : label("closed"),
  );
  ui.voteClock.dataset.urgent = String(
    open && session.endsAt - now <= VOTE_URGENT_MS,
  );
}

// A vote on several heroes: one block per hero, its options side by side.
function renderHeroVotes(session, open) {
  // A vote that comes back too late for its ballots is a new session under the same id.
  if (session.heroes[0].block === undefined) {
    ui.voteHeroes.replaceChildren(...session.heroes.map(heroVoteBlock));
    ui.voteHeroes.dataset.heroes = String(session.heroes.length);
  }
  let total = 0;
  for (const hero of session.heroes) {
    const counts = shownTallies(hero);
    const heroTotal = counts.reduce((sum, count) => sum + count, 0);
    total += heroTotal;
    const standing = voteStanding(counts, hero.champion, open);
    hero.block.classList.toggle("is-decided", standing.winner !== -1);
    hero.tiles.forEach((tile, index) => {
      renderVoteRow(
        tile,
        hero.options[index],
        index,
        counts[index] ?? 0,
        heroTotal,
        standing,
      );
    });
  }
  setText(ui.voteTitle, label("voteAllTitle"));
  renderVoteClock(session, open, Date.now());
  ui.vote.classList.remove("is-decided");
  setText(
    ui.voteHint,
    open
      ? label("voteAllHint", {
          example: session.heroes[0].command,
          votes: votesText(total),
        })
      : voteHint(false, total, 0),
  );
  setText(ui.voteTie, "");
  setText(ui.voteStep, voteQueueLines(session.step).step);
  setText(ui.voteNext, "");
  // The heroes leave the hint one line in the fixed-height source.
  ui.vote.dataset.trim = "3";
}

// Built once per vote; the hero keeps its tiles, which renderVoteRow fills like the single vote's rows.
function heroVoteBlock(hero) {
  const block = document.createElement("div");
  block.className = "vote-hero";
  const head = document.createElement("span");
  head.className = "vote-key vote-hero-key";
  head.textContent = `!${hero.command}`;
  const list = document.createElement("ol");
  list.className = "vote-tiles";
  list.style.setProperty("--tiles", String(hero.optionCount));
  hero.tiles = Array.from({ length: hero.optionCount }, (_, index) =>
    voteTile(index),
  );
  list.append(...hero.tiles.map((tile) => tile.root));
  block.append(head, list);
  hero.block = block;
  return block;
}

function voteTile(index) {
  const root = document.createElement("li");
  root.className = "vote-tile";
  const art = document.createElement("span");
  art.className = "art vote-tile-art";
  const image = document.createElement("img");
  image.alt = "";
  image.decoding = "async";
  image.hidden = true;
  wireImage(image);
  const number = document.createElement("span");
  number.className = "vote-tile-number";
  number.textContent = String(index + 1);
  const count = document.createElement("span");
  count.className = "vote-count";
  art.append(image, number, count);
  const label = document.createElement("span");
  label.className = "vote-tile-label";
  const bar = document.createElement("span");
  bar.className = "vote-bar";
  const fill = document.createElement("span");
  fill.className = "vote-fill";
  bar.append(fill);
  root.append(art, label, bar);
  return { root, image, label, count, fill };
}

// The widget page's source has a fixed height: drop the optional lines, least
// needed first, until the vote fits. One layout read per render.
function fitVote() {
  if (soloWidget !== "vote") return;
  delete ui.vote.dataset.trim;
  const room = window.innerHeight / stageScale;
  const overflow = widgetSize("vote")[1] - room;
  const level = voteTrimLevel(
    overflow,
    ui.voteNext.offsetHeight,
    ui.voteTie.offsetHeight,
  );
  if (level > 0) ui.vote.dataset.trim = String(level);
}

// 1 hides the next hero, 2 the tie rule too, 3 also clamps the hint to one line.
function voteTrimLevel(overflow, nextHeight, tieHeight) {
  if (overflow <= 0) return 0;
  if (overflow <= nextHeight) return 1;
  return overflow <= nextHeight + tieHeight ? 2 : 3;
}

// The question while chat votes, then what chat chose.
function voteTitle(session, winner) {
  const won = session.options[winner];
  if (won !== undefined) {
    const kept = session.champion && winner === 0;
    return label(kept ? "chatKept" : "chatPicked", { skin: won.label });
  }
  const hero = session.heroName ?? label("thisHero");
  return label(session.champion ? "keepOrSwap" : "nextHeroSkin", { hero });
}

// A vote in a hero queue shows its place ("1/3") and the hero after it.
function voteQueueLines(value) {
  const step = voteStepOf(value);
  if (step === null) return { step: "", next: "" };
  return {
    step: label("voteStep", { index: step.index, total: step.total }),
    next: step.next === null ? "" : label("voteNext", { hero: step.next }),
  };
}

function voteStepOf(step) {
  if (!isRecord(step)) return null;
  if (!Number.isInteger(step.index) || !Number.isInteger(step.total))
    return null;
  const next = isText(step.next) ? step.next : null;
  return { index: step.index, total: step.total, next };
}

// shortcut: one and many only, not every language's plural forms; send i18next plurals if a locale needs them.
function voteHint(open, total, optionCount) {
  const votes = votesText(total);
  if (!open) return total > 0 ? votes : label("noVotes");
  return label("voteHint", { max: optionCount, votes });
}

function votesText(total) {
  return label(total === 1 ? "oneVote" : "votes", { n: total });
}

function renderVoteRow(row, option, index, count, total, standing) {
  row.root.hidden = option === null || option === undefined;
  if (row.root.hidden) return;
  setText(
    row.label,
    `${index === standing.crown ? "\u265B " : ""}${option.label}`,
  );
  row.root.classList.toggle("is-crowned", index === standing.crown);
  setImage(row.image, option.image);
  setText(row.count, String(count));
  row.fill.style.transform = `scaleX(${total > 0 ? count / total : 0})`;
  row.root.classList.toggle("is-leader", standing.leads[index] === true);
  row.root.classList.toggle("is-winner", index === standing.winner);
}

function syncScene(next) {
  const previous = lastPhase;
  lastPhase = next.phase;
  if (previous === null || previous === next.phase) return;
  if (demo || !scenesAllowed || next.widgets.scenes !== true) return;
  if (!SCENE_PHASES.has(next.phase)) return;
  const scene = next.scenes[next.phase];
  if (scene) switchScene(String(scene));
}

// setCurrentScene only works with the Browser Source page permission
// "Advanced access to OBS" (control level 4).
function switchScene(scene) {
  const obs = window.obsstudio;
  if (typeof obs?.getControlLevel !== "function") return;
  obs.getControlLevel((level) => {
    if (level >= OBS_CONTROL_ADVANCED) {
      obs.setCurrentScene(scene);
    } else if (!warnedControlLevel) {
      warnedControlLevel = true;
      console.warn(
        "[overlay] Scene switching needs the Browser Source page permission 'Advanced access to OBS'",
      );
    }
  });
}

function backoff(attempt) {
  return Math.min(MAX_BACKOFF_MS, 1000 * 2 ** attempt) + Math.random() * 1000;
}

// The same gate for every chat platform.
function readsChat() {
  if (demo || snapshot === null) return false;
  const { widgets } = snapshot;
  return (
    (wants("skinPopup") && widgets.chatSkin === true) ||
    (wants("vote") && widgets.vote === true)
  );
}

function wantedChannel() {
  if (!readsChat()) return null;
  const { twitchChannel } = snapshot;
  return TWITCH_CHANNEL.test(twitchChannel ?? "") ? twitchChannel : null;
}

function wantedTikTokPort() {
  const port =
    readsChat() && isRecord(snapshot.tiktok) ? snapshot.tiktok.port : null;
  return isPort(port) ? port : null;
}

function wantedSocialStreamUrl() {
  const target =
    readsChat() && isRecord(snapshot.socialStream)
      ? snapshot.socialStream
      : null;
  const raw = target?.session;
  if (!isText(raw) || !SOCIAL_STREAM_SESSION.test(raw)) return null;
  const session = raw.replaceAll("-", "_");
  if (target.mode === "hosted") {
    return `${SOCIAL_STREAM_HOSTED_URL}${session}/4`;
  }
  return target.mode === "local" && isPort(target.port)
    ? `${SOCIAL_STREAM_LOCAL_URL}${target.port}/join/${session}/4`
    : null;
}

function isPort(port) {
  return Number.isInteger(port) && port >= PORT_MIN && port <= PORT_MAX;
}

function syncChat() {
  syncSocket(chat, wantedChannel(), openChat);
  syncSocket(tiktok, wantedTikTokPort(), openTikTok);
  syncSocket(socialStream, wantedSocialStreamUrl(), openSocialStream);
}

// Opens, swaps or closes a chat socket when its target changes.
function syncSocket(connection, target, open) {
  if (target === connection.target) return;
  closeSocket(connection);
  connection.target = target;
  connection.attempts = 0;
  if (target !== null) open();
}

function closeSocket(connection) {
  window.clearTimeout(connection.retryTimer);
  const socket = connection.socket;
  connection.socket = null;
  socket?.close();
}

function retrySocket(connection, open, delay) {
  connection.socket = null;
  connection.attempts += 1;
  connection.retryTimer = window.setTimeout(open, delay);
}

// Handlers check chat.socket so that a replaced socket can never reconnect or
// count votes.
function openChat() {
  const socket = new WebSocket(TWITCH_IRC_URL);
  const channel = chat.target;
  chat.socket = socket;
  socket.addEventListener("open", () => {
    const nick = `justinfan${10000 + Math.floor(Math.random() * 90000)}`;
    socket.send("PASS SCHMOOPIIE");
    // Tags tell which channel a Shared Chat message comes from; Twitch gives them with commands only.
    socket.send("CAP REQ :twitch.tv/tags twitch.tv/commands");
    socket.send(`NICK ${nick}`);
    socket.send(`JOIN #${channel}`);
  });
  socket.addEventListener("message", (event) => {
    if (chat.socket === socket) readIrc(socket, String(event.data));
  });
  socket.addEventListener("close", () => {
    if (chat.socket === socket) {
      retrySocket(chat, openChat, backoff(chat.attempts));
    }
  });
}

// Listens only: nothing is ever sent to TikFinity. It is a desktop app that may
// start after the overlay, so a refused connection retries every 2 s to 30 s.
function openTikTok() {
  const socket = new WebSocket(`${TIKFINITY_URL}${tiktok.target}/`);
  tiktok.socket = socket;
  socket.addEventListener("message", (event) => {
    if (tiktok.socket === socket) readTikFinity(event.data);
  });
  socket.addEventListener("close", () => {
    if (tiktok.socket !== socket) return;
    const delay = CHAT_APP_MIN_BACKOFF_MS * 2 ** tiktok.attempts;
    retrySocket(tiktok, openTikTok, Math.min(MAX_BACKOFF_MS, delay));
  });
}

// TikFinity's event format is undocumented: a chat event carries its fields in
// `data` when that is an object, else at the top level; anything else is
// ignored.
function readTikFinity(data) {
  // A binary frame stringifies to "[object …]", which does not parse.
  const message = parseJson(data);
  if (!isRecord(message)) return;
  // Any event proves TikFinity answers; a bare open may be another program.
  tiktok.attempts = 0;
  if (message.event !== "chat") return;
  const fields = isRecord(message.data) ? message.data : message;
  const user = [fields.uniqueId, fields.userId, fields.nickname].find(
    (name) => isText(name) && name.length <= MAX_NAME_CHARS,
  );
  if (!isText(fields.comment) || user === undefined) return;
  const text = fields.comment.trim();
  if (text.length <= MAX_CHAT_CHARS) onChatMessage(`tiktok:${user}`, text);
}

// Listens only: the URL is the join, so nothing is ever sent. The hosted relay
// drops a quiet socket after about two minutes, so an open resets the delay.
// shortcut: a relay that accepts and then closes at once is retried every 2 s;
// time how long the socket stayed open if that ever floods it.
function openSocialStream() {
  const socket = new WebSocket(socialStream.target);
  socialStream.socket = socket;
  socket.addEventListener("open", () => {
    if (socialStream.socket === socket) socialStream.attempts = 0;
  });
  socket.addEventListener("message", (event) => {
    if (socialStream.socket === socket) readSocialStream(event.data);
  });
  socket.addEventListener("close", () => {
    if (socialStream.socket !== socket) return;
    const delay = CHAT_APP_MIN_BACKOFF_MS * 2 ** socialStream.attempts;
    retrySocket(
      socialStream,
      openSocialStream,
      Math.min(MAX_BACKOFF_MS, delay),
    );
  });
}

// Channel 4 also carries alerts, deletions and commands, told apart by their
// keys. Anyone who knows the session can post there, so every row is checked.
function readSocialStream(data) {
  const message = parseJson(data);
  if (!isRecord(message)) return;
  const row = isRecord(message.overlayNinja) ? message.overlayNinja : message;
  if ("delete" in row || "action" in row || row.event || row.private === true) {
    return;
  }
  const { type, chatmessage } = row;
  if (!isText(type) || type.length > MAX_NAME_CHARS || !isText(chatmessage)) {
    return;
  }
  const source = type.toLowerCase();
  if (source === "captions" || readDirectly(source)) return;
  // Some platforms send a numeric user id.
  const userid = Number.isFinite(row.userid) ? String(row.userid) : row.userid;
  const viewer = [userid, row.chatname].find(
    (name) => isText(name) && name.length <= MAX_NAME_CHARS,
  );
  if (viewer === undefined) return;
  const text = (
    row.textonly === true ? chatmessage : plainText(chatmessage)
  ).trim();
  if (text !== "" && text.length <= MAX_CHAT_CHARS) {
    onChatMessage(`${source}:${viewer}`.toLowerCase(), text);
  }
}

// This page already reads these chats itself: a viewer must not vote twice.
function readDirectly(source) {
  return (
    (source === "twitch" && chat.target !== null) ||
    (source === "tiktok" && tiktok.target !== null)
  );
}

// Emote and link markup removed and entities decoded once; never parsed as HTML.
function plainText(html) {
  return html.replace(HTML_TAG, "").replace(HTML_ENTITY, decodeEntity);
}

function decodeEntity(entity, ref) {
  if (!ref.startsWith("#")) return NAMED_ENTITIES.get(ref) ?? entity;
  const code =
    ref[1] === "x" || ref[1] === "X"
      ? Number.parseInt(ref.slice(2), 16)
      : Number(ref.slice(1));
  return code <= MAX_CODE_POINT ? String.fromCodePoint(code) : entity;
}

function isText(value) {
  // oxlint-disable-next-line anti-slop/no-runtime-typeof -- Chat frames and snapshots are untyped JSON, parsed here at the boundary.
  return typeof value === "string" && value !== "";
}

function readIrc(socket, data) {
  for (const line of data.split("\r\n")) {
    if (line.startsWith("PING")) {
      socket.send(`PONG${line.slice(4)}`);
    } else if (line.startsWith(":tmi.twitch.tv RECONNECT")) {
      socket.close();
    } else if (IRC_JOINED.test(line)) {
      chat.attempts = 0;
    } else {
      const message = IRC_PRIVMSG.exec(line);
      if (message !== null && !fromPartnerChannel(message[1] ?? "")) {
        onChatMessage(`twitch:${message[2]}`, message[3]);
      }
    }
  }
}

// A Shared Chat repeats the other channels' messages in this one.
function fromPartnerChannel(tags) {
  const { "room-id": room, "source-room-id": source } = Object.fromEntries(
    tags.split(";").map((tag) => tag.split("=")),
  );
  return Boolean(source) && source !== room;
}

function onChatMessage(user, text) {
  const command = text.replace(INVISIBLE_CHARS, "").trim().toLowerCase();
  if (command === "!skin") {
    showSkinPopup();
    return;
  }
  const pick = VOTE_COMMAND.exec(command);
  if (pick !== null) {
    castVote(user, Number(pick[1]) - 1);
    return;
  }
  const heroes = voteSession?.heroes;
  if (!heroes) return;
  const heroPick = parseHeroVote(
    command,
    heroes.map((hero) => hero.command),
  );
  if (heroPick !== null) castVote(user, heroPick.option, heroPick.command);
}

function applyFrame(data) {
  applySnapshot(parseSnapshot(data));
}

function countsVotes() {
  return !demo && wants("vote");
}

// Chat keeps voting while the app restarts: an open vote holds the last frame
// until it ends.
function loseFeed() {
  window.clearTimeout(feedStaleTimer);
  const voteLeftMs = voteSession === null ? 0 : voteSession.endsAt - Date.now();
  if (voteLeftMs > 0) {
    feedStaleTimer = window.setTimeout(loseFeed, voteLeftMs);
    return;
  }
  feedStaleTimer = null;
  publishFrame("null");
}

function connectEvents() {
  // Tells the app this page counts chat's votes, so it can warn when none does.
  const votes = countsVotes() ? "&votes=1" : "";
  const source = new EventSource(
    `/api/events?t=${encodeURIComponent(token)}${votes}`,
  );
  source.addEventListener("message", (event) => {
    eventsAttempts = 0;
    window.clearTimeout(feedStaleTimer);
    feedStaleTimer = null;
    publishFrame(event.data);
  });
  // EventSource retries network errors itself, but never after a 401 or a
  // non-stream response, so a closed one is recreated with backoff. While it
  // retries, the last frame stays on stream through a short blip.
  source.addEventListener("error", () => {
    if (source.readyState !== EventSource.CLOSED) {
      feedStaleTimer ??= window.setTimeout(loseFeed, FEED_GRACE_MS);
      return;
    }
    // The app answered and refused this page, as after new links: its count
    // can't be sent, so it drops the vote too.
    window.clearTimeout(feedStaleTimer);
    feedStaleTimer = null;
    publishFrame("null");
    window.setTimeout(connectEvents, backoff(eventsAttempts));
    eventsAttempts += 1;
  });
}

// A browser keeps about six connections per host, and OBS Browser Sources can
// share one pool: with a stream per widget source, the seventh never loads and
// vote posts stall. So one page, elected with a lock, streams for every page
// with the same token and relays each frame; when it closes, the next waiting
// page takes the lock and streams.
// BroadcastChannel has no target origin: it only reaches this origin.
function relay(channel, message) {
  // oxlint-disable-next-line unicorn/require-post-message-target-origin
  channel.postMessage(message);
}

function startFeed() {
  // A page that counts votes keeps its own feed, so the app sees it open even
  // when another OBS page holds the shared one.
  if (
    countsVotes() ||
    window.BroadcastChannel === undefined ||
    navigator.locks === undefined
  ) {
    connectEvents();
    return;
  }
  const name = `dmm-overlay-${token}`;
  const channel = new window.BroadcastChannel(name);
  let lastFrame = null;
  channel.addEventListener("message", (event) => {
    const message = event.data;
    if (!isRecord(message)) return;
    if (message.hello === true && lastFrame !== null) {
      relay(channel, { frame: lastFrame });
    } else if (message.frame !== undefined) {
      applyFrame(message.frame);
    }
  });
  navigator.locks.request(name, () => {
    publishFrame = (data) => {
      lastFrame = data;
      relay(channel, { frame: data });
      applyFrame(data);
    };
    connectEvents();
    // Held until the page closes.
    return new Promise(() => {});
  });
  relay(channel, { hello: true });
}

function tick() {
  if (testUntil !== 0) {
    if (Date.now() >= testUntil) applySnapshot(lastReal);
    else testChatter();
  }
  finishVoteIfDue();
  renderVote();
  renderSessionTime();
  renderShown();
  if (!ui.liveMoment.hidden) renderMoment(widgetData("live"));
  if (!editMode && !ui.popup.root.hidden && Date.now() >= popupHideAt) {
    hidePopup();
  }
}

// Layout size, unaffected by the slot's own scale.
function widgetSize(id) {
  const element = ui.slots.get(id);
  return [element.offsetWidth, element.offsetHeight];
}

function fitStage() {
  const [width, height] = STAGE_SIZE[layout];
  stageScale =
    soloWidget === null
      ? Math.min(window.innerWidth / width, window.innerHeight / height)
      : window.innerWidth / Math.max(1, widgetSize(soloWidget)[0]);
  stage.style.transform = `scale(${stageScale})`;
  // Keeps the editor's outlines and tags one screen pixel thick at any zoom.
  document.documentElement.style.setProperty(
    "--edit-px",
    `${1 / stageScale}px`,
  );
}

// The highest x and y that keep the scaled widget inside the stage.
function keepInside(placement, [width, height]) {
  const [stageWidth, stageHeight] = STAGE_SIZE[layout];
  const limit = (length, stageLength) =>
    Math.max(0, 100 - ((length * placement.scale) / stageLength) * 100);
  const fit = (value, max) => Math.round(clamp(value, 0, max) * 100) / 100;
  return {
    x: fit(placement.x, limit(width, stageWidth)),
    y: fit(placement.y, limit(height, stageHeight)),
    scale: placement.scale,
  };
}

function snapToGrid(value) {
  return Math.round(value / GRID_STEP) * GRID_STEP;
}

// The editor page carries no secrets, so any parent may read what it posts.
function postToEditor(message) {
  window.parent.postMessage(message, "*");
}

function onEditorMessage(event) {
  if (event.source !== window.parent) return;
  const config = event.data;
  if (!isRecord(config) || config.type !== "dmm-overlay-config") return;
  if (!LAYOUTS.includes(config.layout)) return;
  const tiktok = isRecord(config.tiktok) ? config.tiktok : null;
  const view = tiktok === null ? config.layout : "tiktok";
  if (![config.layouts, config.theme, config.widgets].every(isRecord)) return;
  if (view !== layout) {
    // A move or resize under way belongs to the view being left.
    flushPlacement();
    if (drag !== null) {
      ui.slots.get(drag.widget).classList.remove("is-dragging");
      drag = null;
    }
  }
  // The widget being moved keeps its local place: the parent echoes older ones.
  const busy = drag?.widget ?? placeQueue.widget;
  const kept = busy === null ? null : layouts[layout][busy];
  layouts = sanitizeLayouts(config.layouts);
  if (kept !== null && view === layout) layouts[layout][busy] = kept;
  if (tiktok !== null) layouts.tiktok = tiktokPlacements(tiktok.placements);
  theme = sanitizeTheme(config.theme);
  editFlags = Object.fromEntries(
    WIDGET_IDS.map(flagOf).map((flag) => [flag, config.widgets[flag] === true]),
  );
  editShow = isRecord(config.show) ? config.show : null;
  selected = WIDGET_IDS.includes(config.selected) ? config.selected : null;
  showEditVote(voteStepOf(config.voteStep), config.voteAll === true);
  if (view !== layout) {
    layout = view;
    stage.dataset.layout = layout;
    fitStage();
  }
  applyTheme();
  showEditBackdrop(tiktok);
  placeWidgets();
}

// The Look preview's vote follows the vote format: a queue step, or several heroes at once.
function showEditVote(step, all) {
  const vote = snapshot?.vote;
  if (!isRecord(vote)) return;
  const sameStep = JSON.stringify(vote.step ?? null) === JSON.stringify(step);
  if (sameStep && Array.isArray(vote.heroes) === all) return;
  applySnapshot({
    ...snapshot,
    vote: {
      ...vote,
      id: `demo-${Date.now()}`,
      step: step ?? undefined,
      heroes: all ? demoVoteHeroes(vote.options) : undefined,
    },
  });
}

function demoVoteHeroes(options) {
  return ["Haze", "Mina", "Violet"].map((heroName) => ({
    id: `demo:${heroName}`,
    heroName,
    command: heroName.toLowerCase().replace(/[^a-z0-9]/g, ""),
    champion: true,
    options,
  }));
}

function tiktokPlacements(value) {
  const given = isRecord(value) ? value : {};
  return Object.fromEntries(
    WIDGET_IDS.filter((id) => isRecord(given[id])).map((id) => [
      id,
      sanitizePlacement(given[id], DEFAULT_LAYOUTS.vertical[id]),
    ]),
  );
}

// The TikTok view draws the background and the game band behind the widgets.
function showEditBackdrop(tiktok) {
  if (tiktok === null) {
    document.querySelector(".backdrop-art")?.remove();
    document.querySelector(".backdrop-game")?.remove();
    document.body.classList.remove("backdrop");
    backdropDrawn = "";
    return;
  }
  if (!document.querySelector(".backdrop-art")) {
    mountBackdrop();
    const game = document.createElement("div");
    game.className = "backdrop-game";
    game.setAttribute("aria-hidden", "true");
    stage.before(game);
  }
  // textContent renders any value as plain text.
  document.querySelector(".backdrop-game").textContent = tiktok.gameLabel ?? "";
  const shown = sanitizeBackdrop(tiktok.backdrop);
  document.body.style.setProperty("--bd-game-top", String(shown.gameTop));
  applyBackdrop(shown);
}

function select(widget) {
  selected = widget;
  placeWidgets();
  postToEditor({ type: "dmm-overlay-select", widget });
}

function movePlacement(widget, placement) {
  layouts[layout][widget] = placement;
  placeWidgets();
  queuePlacement(widget);
}

// At most one place message per PLACE_THROTTLE_MS; the latest one always goes.
function queuePlacement(widget) {
  if (placeQueue.widget !== null && placeQueue.widget !== widget) {
    flushPlacement();
  }
  placeQueue.widget = widget;
  const wait = PLACE_THROTTLE_MS - (Date.now() - placeQueue.sentAt);
  if (wait <= 0) flushPlacement();
  else if (placeQueue.timer === 0) {
    placeQueue.timer = window.setTimeout(flushPlacement, wait);
  }
}

function flushPlacement() {
  window.clearTimeout(placeQueue.timer);
  placeQueue.timer = 0;
  const widget = placeQueue.widget;
  if (widget === null) return;
  placeQueue.widget = null;
  placeQueue.sentAt = Date.now();
  const placement = { ...layouts[layout][widget] };
  postToEditor({ type: "dmm-overlay-place", layout, widget, placement });
}

function onEditPointerDown(event) {
  if (event.button !== 0 || layout === "tiktok") return;
  const element = event.target.closest(".slot");
  const widget = element === null ? null : element.dataset.widget;
  select(widget);
  if (widget === null) return;
  event.preventDefault();
  element.setPointerCapture(event.pointerId);
  element.classList.add("is-dragging");
  drag = {
    widget,
    pointerId: event.pointerId,
    startX: event.clientX,
    startY: event.clientY,
    origin: layouts[layout][widget],
    size: widgetSize(widget),
    moving: false,
  };
}

function onEditPointerMove(event) {
  if (drag === null || event.pointerId !== drag.pointerId) return;
  const distance = Math.hypot(
    event.clientX - drag.startX,
    event.clientY - drag.startY,
  );
  // A click with a jittery hand selects without snapping the widget.
  if (!drag.moving && distance < DRAG_THRESHOLD_PX) return;
  drag.moving = true;
  const [stageWidth, stageHeight] = STAGE_SIZE[layout];
  const dx = (event.clientX - drag.startX) / stageScale / stageWidth;
  const dy = (event.clientY - drag.startY) / stageScale / stageHeight;
  const moved = {
    x: snapToGrid(drag.origin.x + dx * 100),
    y: snapToGrid(drag.origin.y + dy * 100),
    scale: drag.origin.scale,
  };
  movePlacement(drag.widget, keepInside(moved, drag.size));
}

function onEditPointerUp(event) {
  if (drag === null || event.pointerId !== drag.pointerId) return;
  ui.slots.get(drag.widget).classList.remove("is-dragging");
  drag = null;
  flushPlacement();
}

function rescale(step) {
  if (selected === null || layout === "tiktok") return;
  const current = layouts[layout][selected];
  const scale = clamp(
    Math.round((current.scale + step) * 100) / 100,
    SCALE_MIN,
    SCALE_MAX,
  );
  if (scale === current.scale) return;
  movePlacement(
    selected,
    keepInside({ ...current, scale }, widgetSize(selected)),
  );
}

// Only over the selected widget: elsewhere the wheel scrolls DMM's page.
function onEditWheel(event) {
  const slot = event.target.closest?.(".slot");
  if (selected === null || event.deltaY === 0) return;
  if (slot?.dataset.widget !== selected) return;
  event.preventDefault();
  rescale(event.deltaY < 0 ? SCALE_STEP : -SCALE_STEP);
}

function nudge([dx, dy]) {
  if (layout === "tiktok") return;
  const current = layouts[layout][selected];
  movePlacement(
    selected,
    keepInside(
      { ...current, x: current.x + dx, y: current.y + dy },
      widgetSize(selected),
    ),
  );
}

function onEditKey(event) {
  if (selected === null) return;
  const step = SCALE_KEYS.get(event.key);
  const move = NUDGE_KEYS.get(event.key);
  if (step === undefined && move === undefined) return;
  event.preventDefault();
  if (move) nudge(move);
  else rescale(step);
}

function startEditor() {
  stage.dataset.edit = "";
  window.addEventListener("message", onEditorMessage);
  window.addEventListener("pointerdown", onEditPointerDown);
  window.addEventListener("pointermove", onEditPointerMove);
  window.addEventListener("pointerup", onEditPointerUp);
  window.addEventListener("pointercancel", onEditPointerUp);
  window.addEventListener("wheel", onEditWheel, { passive: false });
  window.addEventListener("keydown", onEditKey);
}

function demoArt(base, accent) {
  const svg =
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 160 100">` +
    `<rect width="160" height="100" fill="${base}"/>` +
    `<circle cx="112" cy="34" r="44" fill="${accent}" opacity=".5"/>` +
    `<path d="M0 100 58 46 110 100Z" fill="${accent}" opacity=".3"/></svg>`;
  return `data:image/svg+xml,${encodeURIComponent(svg)}`;
}

function demoSnapshot(now) {
  const worn = demoArt("#3b2a17", "#e8d6a8");
  const bloom = demoArt("#1d2433", "#9fb4e0");
  const ashen = demoArt("#2b2522", "#c98b6b");
  const brass = demoArt("#23291f", "#c7c07a");
  return {
    v: 1,
    phase: "match",
    widgets: {
      live: true,
      skin: true,
      nextSkin: true,
      rank: true,
      session: true,
      chatSkin: true,
      vote: true,
      scenes: false,
    },
    twitchChannel: null,
    live: {
      heroName: "Haze",
      kills: 7,
      deaths: 2,
      assists: 11,
      souls: 18450,
      level: 21,
      clockSeconds: 1421,
      teamSouls: 96300,
      enemySouls: 93100,
    },
    skin: {
      heroName: "Haze",
      name: "Gilded Requiem",
      author: "Demo Author",
      image: worn,
      url: null,
      nsfw: false,
    },
    nextSkin: {
      heroName: "Haze",
      name: "Midnight Bloom",
      author: "Sample Modder",
      image: bloom,
      url: null,
      nsfw: false,
      timing: "nextMatch",
    },
    rank: { label: "Arcanist 3", image: null },
    session: { wins: 3, losses: 1, rankDelta: 2, since: now - 8040000 },
    vote: {
      id: "demo",
      heroName: "Haze",
      endsAt: now + DEMO_VOTE_MS,
      champion: true,
      options: [
        { label: "Gilded Requiem", image: worn },
        { label: "Ashen Veil", image: ashen },
        { label: "Brass Tide", image: brass },
      ],
    },
    scenes: { menu: "", queue: "", loading: "", match: "", postgame: "" },
  };
}

// Demo chatter goes through the real chat handler so that the preview shows
// the vote and popup code paths, not a mock of them.
function demoChatter() {
  const now = Date.now();
  const vote = snapshot.vote;
  if (now > vote.endsAt + VOTE_LINGER_MS) {
    const endsAt = now + DEMO_VOTE_MS;
    applySnapshot({
      ...snapshot,
      vote: { ...vote, id: `demo-${now}`, endsAt },
    });
    return;
  }
  const roll = Math.random();
  const option = DEMO_VOTE_WEIGHTS.findIndex((weight) => roll < weight);
  const heroes = Array.isArray(vote.heroes) ? vote.heroes : [];
  const hero = heroes[Math.floor(Math.random() * heroes.length)];
  const command = hero ? `!${hero.command} ${option + 1}` : `!${option + 1}`;
  onChatMessage(`viewer${Math.floor(Math.random() * 60)}`, command);
  if (roll < 0.04) onChatMessage("viewer0", "!skin");
}

function startDemo() {
  applySnapshot(demoSnapshot(Date.now()));
  window.setTimeout(() => onChatMessage("viewer0", "!skin"), 1500);
  window.setInterval(demoChatter, 900);
}

const BACKDROP_PATTERNS = new Set(["night-street", "palace", "rays", "plain"]);
const BACKDROP_MOTIONS = new Set(["still", "calm", "lively"]);
// keep in sync with TIKTOK_GAME_TOP and DEFAULT_OVERLAY_BACKDROP
// (src/lib/stream-overlay/): the snapshot carries the real values, this only
// draws the first frame.
const DEFAULT_BACKDROP = {
  pattern: "night-street",
  color: null,
  frame: true,
  motion: "still",
  gameTop: 22,
};
// The scenes are drawn on a 1080-wide canvas; the game is a full-width 16:9 band.
const BD_WIDTH = 1080;
const BD_BAND = (BD_WIDTH * 9) / 16;
// TikTok's buttons start at x 86% (929) from 45% down; a bulb's halo reaches 15 past its center.
const BD_CLEAR_RIGHT = 900;
// The background never sees a vote before the first snapshot: undefined until then.
let backdropVoteId;
let backdropShown = DEFAULT_BACKDROP;
let backdropDrawn = "";

function sanitizeBackdrop(value) {
  const given = isRecord(value) ? value : {};
  return {
    pattern: BACKDROP_PATTERNS.has(given.pattern)
      ? given.pattern
      : DEFAULT_BACKDROP.pattern,
    color: given.color === null ? null : colorOr(given.color, null),
    frame: given.frame !== false,
    motion: BACKDROP_MOTIONS.has(given.motion)
      ? given.motion
      : DEFAULT_BACKDROP.motion,
    gameTop: numberIn(given.gameTop, 0, 60, DEFAULT_BACKDROP.gameTop),
  };
}

// Flat SVG shapes; every color comes from a class in overlay.css, so the
// accent (--bd-rgb) changes without a redraw.
const bdRect = (x, y, w, h, cls) =>
  `<rect x="${x}" y="${y}" width="${w}" height="${h}" class="${cls}"/>`;
const bdCircle = (cx, cy, r, cls) =>
  `<circle cx="${cx}" cy="${cy}" r="${r}" class="${cls}"/>`;
const bdPath = (d, cls) => `<path d="${d}" class="${cls}"/>`;

// A neon tube as three flat strokes, no blur: the encoder keeps hard edges.
function bdNeon(d, w = 1) {
  const core = Math.max(6, 6 * w);
  const glow = Math.max(core + 6, 11 * w);
  const halo = Math.max(glow + 10, 22 * w);
  const tube = [
    ["bd-n-halo", halo],
    ["bd-n-glow", glow],
    ["bd-n-core", core],
  ]
    .map(
      ([cls, width]) =>
        `<path d="${d}" class="${cls}" stroke-width="${width}"/>`,
    )
    .join("");
  // Each sign flickers on its own beat; the path length is a stable offset.
  return `<g class="bd-neon" style="animation-delay: -${d.length % 13}s">${tube}</g>`;
}

const bdBulb = (cx, cy, r) =>
  bdCircle(cx, cy, r * 1.6, "bd-bulb-halo") + bdCircle(cx, cy, r, "bd-bulb");

// A marquee row: every third bulb shares a phase group, so a chase animates
// three groups rather than each bulb.
function bdBulbs(x0, x1, y, step, r = 8) {
  const phases = ["", "", ""];
  let i = 0;
  for (let x = x0; x <= x1; x += step) phases[i++ % 3] += bdBulb(x, y, r);
  return phases
    .map((s, k) => `<g class="bd-chase bd-chase-${k}">${s}</g>`)
    .join("");
}

// A crescent: the outer circle less an offset inner one, as one path.
function bdCrescent(cx, cy, r) {
  const [dx, dy, r2] = [r * 0.45, -r * 0.3, r * 0.86];
  const d = Math.hypot(dx, dy);
  const a = (r * r - r2 * r2 + d * d) / (2 * d);
  const h = Math.sqrt(r * r - a * a);
  const [px, py] = [cx + (a * dx) / d, cy + (a * dy) / d];
  const [ox, oy] = [(-dy * h) / d, (dx * h) / d];
  const [t1x, t1y, t2x, t2y] = [px + ox, py + oy, px - ox, py - oy];
  return `M${t1x} ${t1y} A${r} ${r} 0 1 1 ${t2x} ${t2y} A${r2} ${r2} 0 0 0 ${t1x} ${t1y} Z`;
}

// The rails above and below the game: a solid accent fascia touches the
// game, a flat bracket caps each end at the canvas edge.
function bdRails(top, bottom, rail, decorate) {
  let s = "";
  for (const [y, dir] of [
    [top - rail, -1],
    [bottom, 1],
  ]) {
    s += bdRect(0, y, BD_WIDTH, rail, "bd-rail");
    s += decorate(dir < 0 ? y + rail / 2 - 5 : y + rail / 2 + 5);
    s += bdRect(0, dir < 0 ? y + rail - 9 : y, BD_WIDTH, 9, "bd-fascia");
    for (const x of [0, BD_WIDTH - 14]) {
      s += bdRect(x, y - 6, 14, rail + 12, "bd-cap");
      s += bdRect(x + 4, y, 6, rail, "bd-rail");
    }
  }
  return `<g class="bd-frame">${s}</g>`;
}

// The vote pulse: the rails flare in the accent and the fascia burns cream.
// Drawn over the rails, the only strip the widgets never cover; drawn even
// without the frame.
const bdGlow = (top, bottom, rail) =>
  `<g class="bd-glow">${[top - rail, bottom]
    .map((y) => bdRect(0, y, BD_WIDTH, rail, "bd-glow-band"))
    .join(
      "",
    )}${bdRect(0, top - 9, BD_WIDTH, 9, "bd-cream")}${bdRect(0, bottom, BD_WIDTH, 9, "bd-cream")}</g>`;

// Arched shop window: lit glass with a sunrise fan of thick mullions.
function bdArch(x0, x1, top, bottom, tall) {
  const r = (x1 - x0) / 2;
  const cx = x0 + r;
  const spring = top + r;
  const glass = `M${x0} ${bottom} V${spring} A${r} ${r} 0 0 1 ${x1} ${spring} V${bottom} Z`;
  let fan = `M${x0} ${spring} H${x1} M${cx} ${spring} V${bottom}`;
  for (const angle of [-60, -30, 0, 30, 60]) {
    const t = ((angle - 90) * Math.PI) / 180;
    fan += ` M${cx} ${spring} L${cx + Math.cos(t) * r} ${spring + Math.sin(t) * r}`;
  }
  return (
    bdPath(glass, tall ? "bd-glass-hi" : "bd-glass") +
    bdPath(fan, "bd-mullion") +
    bdPath(glass, "bd-casing")
  );
}

// An enamel blade sign in the margin beside a widget; its marks sit in the
// 40px the widget leaves clear.
function bdBlade(y0, y1) {
  return (
    `<rect x="-6" y="${y0}" width="66" height="${y1 - y0}" rx="6" class="bd-enamel"/>` +
    `<rect x="-6" y="${y0}" width="66" height="${y1 - y0}" rx="6" class="bd-enamel-rim"/>` +
    bdPath(bdCrescent(20, y0 + 38, 14), "bd-cream") +
    bdNeon(`M20 ${y0 + 76} V${y1 - 44}`, 0.6) +
    bdCircle(20, y1 - 24, 7, "bd-cream")
  );
}

// The house mark: a lozenge pierced by a bar, a lamp hung beneath it.
const bdLozenge = (cx, cy, h) =>
  bdNeon(
    `M${cx} ${cy - h} L${cx + h * 0.62} ${cy} L${cx} ${cy + h} L${cx - h * 0.62} ${cy} Z M${cx} ${cy - h * 1.5} V${cy + h * 1.5}`,
  ) + bdCircle(cx, cy + h * 1.85, h * 0.2, "bd-cream");

// A shop lantern on its chain, the flame lit in cream.
const bdLantern = (cx, cy) =>
  bdPath(`M${cx} ${cy - 120} V${cy - 58}`, "bd-chain") +
  bdNeon(
    `M${cx - 20} ${cy - 44} L${cx} ${cy - 60} L${cx + 20} ${cy - 44} Z M${cx - 22} ${cy - 44} H${cx + 22} L${cx + 30} ${cy} L${cx + 22} ${cy + 44} H${cx - 22} L${cx - 30} ${cy} Z`,
    0.8,
  ) +
  `<ellipse cx="${cx}" cy="${cy}" rx="9" ry="17" class="bd-cream"/>`;

// Long flat fog lobes, wider than the canvas so the drift never shows an edge.
function bdFog(y, lobes, cls) {
  let s = "";
  lobes.forEach(([x, r], i) => {
    s += `<ellipse cx="${x}" cy="${y + (i % 2) * 14}" rx="${r * (1.5 + (i % 3) * 0.3)}" ry="${r * 0.62}"/>`;
  });
  return `<g class="${cls}">${s}<rect x="-120" y="${y}" width="${BD_WIDTH + 240}" height="2000"/></g>`;
}

// Night street: a moonlit tower crown over the top widget, a deco shop front
// with lit arches under the bottom one, marquee bulbs on the rails.
function drawNightStreet(height, top, bottom) {
  const b = bottom;
  return [
    bdRect(0, 0, BD_WIDTH, height, "bd-ns-sky"),
    bdRect(0, 0, BD_WIDTH, 64, "bd-ns-sky-top"),
    bdPath(bdCrescent(470, 82, 52), "bd-moon"),
    bdPath(
      `M600 ${top} V150 H622 V118 H646 V88 H668 V40 H692 V88 H714 V118 H738 V150 H760 V${top} Z`,
      "bd-ns-tower",
    ),
    bdNeon("M624 150 L680 50 L736 150 M646 150 L680 90 L714 150", 0.8),
    bdRect(676, 6, 8, 34, "bd-cream"),
    bdBlade(168, top - 46),
    bdRect(1046, 156, 34, top - 190, "bd-ns-tower"),
    [176, 224, 272, 320, 368]
      .filter((y) => y < top - 50)
      .map((y) => bdBulb(1061, y, 8))
      .join(""),
    bdRect(0, b, BD_WIDTH, 330, "bd-ns-tower"),
    bdBlade(b + 46, b + 286),
    bdRect(0, b + 326, BD_WIDTH, height, "bd-ns-wall"),
    bdRect(0, b + 310, BD_WIDTH, 82, "bd-ns-ledge"),
    // Below the band, art stays left of TikTok's button column (TIKTOK_COVERED).
    // Under TikTok's comments: dimmed so the chat stays readable.
    `<g class="bd-ns-foot">${bdBulbs(27, BD_CLEAR_RIGHT, b + 351, 54, 9)}</g>`,
    bdArch(40, 280, b + 430, b + 790, false),
    bdArch(320, 560, b + 430, b + 790, false),
    bdArch(590, 900, b + 380, b + 790, true),
    `<g class="bd-ns-front">${bdLantern(440, b + 600)}${bdCircle(745, b + 590, 92, "bd-ns-backing")}${bdLozenge(745, b + 580, 50)}</g>`,
    bdFog(
      b + 700,
      [
        [-20, 70],
        [90, 95],
        [210, 70],
        [330, 100],
        [470, 80],
        [600, 105],
        [740, 75],
        [860, 100],
        [990, 85],
        [1100, 70],
      ],
      "bd-fog bd-fog-a",
    ),
    bdFog(
      b + 800,
      [
        [30, 60],
        [150, 80],
        [290, 55],
        [420, 85],
        [560, 60],
        [690, 80],
        [830, 60],
        [960, 85],
        [1080, 60],
      ],
      "bd-fog bd-fog-b",
    ),
    bdRails(top, bottom, 34, (y) =>
      bdBulbs(27, y > top ? BD_CLEAR_RIGHT : BD_WIDTH, y, 54),
    ),
    bdGlow(top, bottom, 34),
  ].join("");
}

// A stone mass: fixed face, accent cap and lit left edge, shaded right edge.
function bdMass(x, y, w, h, face, { cap = 10, lit = true } = {}) {
  let s = bdRect(x, y, w, h, face);
  if (lit) s += bdRect(x, y, 8, h, "bd-edge");
  s += bdRect(x + w - 8, y, 8, h, "bd-pa-shade");
  if (cap) s += bdRect(x, y, w, cap, "bd-edge");
  return s;
}

// Palace: a stepped crown and canopy over the top widget, proscenium piers
// down both margins, a lit stage with a stepped doorway under the bottom one.
function drawPalace(height, top, bottom) {
  const b = bottom;
  const tower = [
    [200, 168, "bd-pa-stone-1"],
    [146, 112, "bd-pa-stone-2"],
    [94, 62, "bd-pa-stone-3"],
    [44, 0, "bd-pa-stone-4"],
  ];
  const piers = (from) => {
    let s = "";
    for (const flip of [false, true]) {
      for (const [w, y, face] of tower) {
        const y0 = Math.max(y, from);
        s += bdMass(flip ? BD_WIDTH - w : 0, y0, w, height - y0, face, {
          cap: y0 === y ? 10 : 0,
          lit: !flip,
        });
      }
      s += bdRect(
        flip ? BD_WIDTH - 32 : 14,
        Math.max(40, from),
        18,
        height,
        "bd-pa-flute",
      );
    }
    return s;
  };
  let stage = bdMass(200, b + 310, 680, height, "bd-pa-stone-3");
  stage += bdRect(220, b + 326, 640, 40, "bd-pa-recess");
  stage += bdBulbs(256, 824, b + 346, 56, 9);
  stage += bdMass(140, b + 390, 800, height, "bd-pa-stone-2");
  stage += bdMass(70, b + 480, 940, height, "bd-pa-stone-1");
  // The footlights' wash on the steps, in falling bands rather than a gradient.
  stage += `<g class="bd-pa-wash">${[
    [220, b + 366, 640, 24, 0.34],
    [140, b + 390, 800, 40, 0.2],
    [140, b + 430, 800, 50, 0.1],
  ]
    .map(
      ([x, y, w, h, a]) =>
        `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill-opacity="${a}"/>`,
    )
    .join("")}</g>`;
  // The doorway sits under TikTok's comments: close tones, no accent.
  [
    [330, 570, 420, "bd-pa-door-1"],
    [380, 630, 320, "bd-pa-door-2"],
    [430, 690, 220, "bd-pa-door-1"],
    [480, 750, 120, "bd-pa-door-2"],
  ].forEach(([x, y, w, face]) => {
    stage += bdRect(x, b + y, w, height, face);
    stage += bdRect(x, b + y, w, 6, "bd-pa-door-cap");
  });
  let crown = "";
  for (const [x, y, w, face] of [
    [380, 82, 320, "bd-pa-stone-2"],
    [440, 46, 200, "bd-pa-stone-3"],
    [500, 14, 80, "bd-pa-stone-4"],
  ]) {
    crown += bdMass(x, y, w, 160 - y, face);
  }
  crown += bdRect(230, 112, 620, 48, "bd-pa-recess");
  crown += bdRect(230, 112, 620, 8, "bd-edge");
  crown += bdBulbs(270, 810, 138, 54, 9);
  const blocks = (y) => {
    let s = "";
    for (let x = 30; x < BD_WIDTH; x += 120)
      s += bdRect(x, y - 5, 60, 10, "bd-block");
    return s;
  };
  return [
    bdRect(0, 0, BD_WIDTH, height, "bd-pa-sky"),
    crown,
    piers(0),
    stage,
    // Whole pixel: a fractional start blends a visible seam row.
    piers(Math.round(b + 310)),
    bdRect(0, top, BD_WIDTH, BD_BAND, "bd-pa-well"),
    bdRails(top, bottom, 28, blocks),
    bdGlow(top, bottom, 28),
  ].join("");
}

// Plain shows the page's own background, so its glow layer shows through.
function drawPlain(_height, top, bottom) {
  return bdRails(top, bottom, 22, () => "") + bdGlow(top, bottom, 22);
}

// Rays: the sunburst is an HTML layer under the SVG (see bdLayers); the SVG
// only adds the frame and the vote pulse.
function drawRays(_height, top, bottom) {
  return bdRails(top, bottom, 22, () => "") + bdGlow(top, bottom, 22);
}

const BACKDROP_SCENES = {
  "night-street": drawNightStreet,
  palace: drawPalace,
  rays: drawRays,
  plain: drawPlain,
};

// A square layer centred on the band that still covers the farthest corner
// when it turns, in vw so it follows the canvas (1080 units = 100vw).
function bdLayer(cls, height, top, reach) {
  const cy = top + BD_BAND / 2;
  const r = reach ?? Math.hypot(BD_WIDTH / 2, Math.max(cy, height - cy)) + 8;
  const vw = (n) => `${((n * 100) / BD_WIDTH).toFixed(3)}vw`;
  return `<div class="${cls}" style="left:${vw(BD_WIDTH / 2 - r)};top:${vw(cy - r)};width:${vw(2 * r)};height:${vw(2 * r)}"></div>`;
}

// The layers that move as one compositor texture: the rays turn, the plain glow breathes.
const BACKDROP_LAYERS = {
  rays: (height, top) => bdLayer("bd-rays", height, top),
  plain: (height, top) => bdLayer("bd-halo", height, top, 760),
};

// Redraws only when the scene or the canvas changes: a redraw restarts the
// fog drift and would cut a running pulse.
function drawBackdrop() {
  const art = document.querySelector(".backdrop-art");
  const { pattern, gameTop } = backdropShown;
  const height = Math.round(
    (BD_WIDTH * window.innerHeight) / Math.max(1, window.innerWidth),
  );
  const key = `${pattern} ${gameTop} ${height}`;
  if (!art || key === backdropDrawn) return;
  backdropDrawn = key;
  const top = (gameTop / 100) * height;
  art.innerHTML = `${BACKDROP_LAYERS[pattern]?.(height, top) ?? ""}<svg viewBox="0 0 ${BD_WIDTH} ${height}" preserveAspectRatio="none">${BACKDROP_SCENES[pattern](height, top, top + BD_BAND)}</svg>`;
}

function applyBackdrop(backdrop) {
  const body = document.body;
  backdropShown = backdrop;
  body.classList.toggle("backdrop-no-frame", !backdrop.frame);
  // Motion is CSS only: switching it never redraws the scene.
  body.dataset.bdMotion = backdrop.motion;
  body.style.setProperty(
    "--bd-rgb",
    rgb(backdrop.color ?? theme.accent).join(", "),
  );
  drawBackdrop();
}

// One pulse of the band when a vote opens; a snapshot that only updates the
// same vote, or the vote already open at connect, does not pulse.
function pulseOnNewVote(vote) {
  const id = isRecord(vote) && isText(vote.id) ? vote.id : null;
  const first = backdropVoteId === undefined;
  if (id === backdropVoteId) return;
  backdropVoteId = id;
  if (first || id === null || !theme.animations) return;
  const art = document.querySelector(".backdrop-art");
  art.classList.remove("is-pulsing");
  // Reading layout restarts the animation when a pulse is still running.
  void art.offsetWidth;
  art.classList.add("is-pulsing");
}

// Before the stage, so the editor's widgets draw over it.
function mountBackdrop() {
  document.body.classList.add("backdrop");
  const art = document.createElement("div");
  art.className = "backdrop-art";
  art.setAttribute("aria-hidden", "true");
  art.addEventListener("animationend", (event) => {
    if (event.animationName === "backdrop-pulse") {
      art.classList.remove("is-pulsing");
    }
  });
  stage.before(art);
  window.addEventListener("resize", drawBackdrop);
}

function startBackdrop() {
  stage.hidden = true;
  mountBackdrop();
  applyBackdrop(DEFAULT_BACKDROP);
  if (token === "") return;
  // Reads only the theme, the background and whether a vote is open: this page never joins chat or votes.
  // shortcut: relies on EventSource's own retry; a 401 after a token change needs a source reload.
  const source = new EventSource(`/api/events?t=${encodeURIComponent(token)}`);
  source.addEventListener("message", (event) => {
    let next = null;
    try {
      next = JSON.parse(event.data);
    } catch {
      return;
    }
    if (!isRecord(next)) return;
    theme = sanitizeTheme(next.theme);
    applyTheme();
    applyBackdrop(sanitizeBackdrop(next.backdrop));
    pulseOnNewVote(next.vote);
  });
}

if (backdrop) startBackdrop();
else startOverlay();

function startOverlay() {
  for (const img of document.querySelectorAll("img")) wireImage(img);
  stage.dataset.layout = layout;
  if (soloWidget !== null) stage.dataset.solo = "";
  applyTheme();
  placeWidgets();
  fitStage();
  window.addEventListener("resize", fitStage);
  window.addEventListener("resize", renderVote);
  window.setInterval(tick, TICK_MS);
  if (editMode) startEditor();

  if (demo) {
    startDemo();
  } else if (token === "") {
    console.warn(
      "[overlay] The URL has no token; copy it again from Deadlock Mod Manager",
    );
  } else {
    startFeed();
  }
}
