import type { CountedVotes } from "./vote-tallies";
import type { LiveScoreboard } from "@/types/generated/LiveScoreboard";
import type { StreamOverlayStatus } from "@/types/generated/StreamOverlayStatus";
import type { LocalMod } from "@/types/mods";
import type {
  SocialStreamTarget,
  StreamSocialStream,
} from "./social-stream-settings";

export type OverlayPhase =
  | "offline"
  | "menu"
  | "queue"
  | "loading"
  | "match"
  | "postgame";

export type OverlayScenePhase = Exclude<OverlayPhase, "offline">;

export type OverlayWidgets = {
  live: boolean;
  skin: boolean;
  nextSkin: boolean;
  rank: boolean;
  session: boolean;
  chatSkin: boolean;
  vote: boolean;
  scenes: boolean;
};

export type OverlayWidget = keyof OverlayWidgets;

/** TikTok LIVE chat comes in through the TikFinity desktop app on this local port. */
export type StreamTikTok = { enabled: boolean; port: number };

/** OBS scene names per phase; an empty name leaves the scene alone. */
export type OverlayScenes = Record<OverlayScenePhase, string>;

export type OverlayLayout = "horizontal" | "vertical";

/** A widget source DMM makes in OBS: the TikTok scene has a wide vote of its own. */
export type ObsWidgetId = OverlayWidgetId | "tiktokVote";

/** A widget the page draws on its own; `skinPopup` shows with the `chatSkin` flag. */
export type OverlayWidgetId =
  | "rank"
  | "session"
  | "live"
  | "skin"
  | "nextSkin"
  | "vote"
  | "skinPopup";

/** Top-left corner in percent of the canvas, and a scale factor. */
export type WidgetPlacement = { x: number; y: number; scale: number };

export type OverlayLayoutPlacements = Record<OverlayWidgetId, WidgetPlacement>;

export type OverlayLayouts = Record<OverlayLayout, OverlayLayoutPlacements>;

/** The editor also shows DMM's TikTok scene, read only; it is no saved layout. */
export type EditorView = OverlayLayout | "tiktok";

export type TikTokPlacements = Partial<OverlayLayoutPlacements>;

export type OverlayFont = "sans" | "serif" | "mono";

export type OverlayTestKind =
  | "match"
  | "vote"
  | "skin"
  | "kill"
  | "assist"
  | "death";

/** A sample event the page shows over its real content until `until` (epoch ms). */
export type OverlayTest = { id: string; kind: OverlayTestKind; until: number };

export type OverlayMomentKind =
  | "death"
  | "kill"
  | "assist"
  | "multiKill"
  | "matchStart"
  | "matchEnd";

/** A banner over the live widget until `until` (epoch ms); `count` is the local player's own tally. */
export type OverlayMoment = {
  id: string;
  kind: OverlayMomentKind;
  until: number;
  count: number | null;
};

/** When a widget shows; "inMatch" runs from the loading screen to the end screen. */
export type OverlayShowWhen =
  | "always"
  | "inMatch"
  | "outOfMatch"
  | "onKill"
  | "onDeath";

export type OverlayShowConditions = Record<OverlayWidgetId, OverlayShowWhen>;

/** A scene the page draws behind the game. */
export type OverlayBackdropPattern =
  | "night-street"
  | "palace"
  | "rays"
  | "plain";

/** How much a background moves; Still survives TikTok's compression best. */
export type OverlayBackdropMotion = "still" | "calm" | "lively";

/** A ready-made TikTok background, or "custom" for one in the streamer's own color. */
export type OverlayBackdropPreset = OverlayBackdropPattern | "custom";

/** A scene in a color of the streamer's choosing. */
export type OverlayBackdropCustom = {
  pattern: OverlayBackdropPattern;
  /** `#rrggbb`. */
  color: string;
};

/** DMM's background behind the game on the TikTok canvas. */
export type OverlayBackdrop = {
  preset: OverlayBackdropPreset;
  /** Drawn while `preset` is "custom". */
  custom: OverlayBackdropCustom;
  /** The frame around the game band. */
  frame: boolean;
  motion: OverlayBackdropMotion;
};

/** The background the page draws, with the game band DMM places in OBS. */
export type OverlayBackdropView = {
  pattern: OverlayBackdropPattern;
  /** `#rrggbb`, or null to follow the theme's accent. */
  color: string | null;
  frame: boolean;
  motion: OverlayBackdropMotion;
  /** Top of the game band, percent of the canvas height. */
  gameTop: number;
};

export type OverlayTheme = {
  /** `#rrggbb`, like `panel` and `text`. */
  accent: string;
  panel: string;
  /** Percent. */
  panelOpacity: number;
  text: string;
  /** Corner radius in px. */
  radius: number;
  fontScale: number;
  font: OverlayFont;
  animations: boolean;
};

export type SkinCard = {
  heroName: string;
  name: string | null;
  author: string | null;
  image: string | null;
  url: string | null;
  nsfw: boolean;
};

type NextSkinTiming = "nextMatch" | "hideout";

export type OverlayLive = {
  heroName: string | null;
  kills: number | null;
  deaths: number | null;
  assists: number | null;
  souls: number | null;
  level: number | null;
  clockSeconds: number | null;
  teamSouls: number | null;
  enemySouls: number | null;
};

export type OverlayRank = { label: string; image: string | null };

export type OverlaySession = {
  wins: number;
  losses: number;
  rankDelta: number | null;
  /** Unix ms. */
  since: number;
};

type OverlayVoteOption = { label: string; image: string | null };

/** A vote's place in "Heroes in turn"; `index` counts from 1. */
export type VoteStep = { index: number; total: number; next: string | null };

export type OverlayVote = {
  id: string;
  heroName: string;
  /** Unix ms. */
  endsAt: number;
  options: OverlayVoteOption[];
  /** Option 0 is the hero's current skin, which a win or a tie keeps. */
  champion: boolean;
  /** Set while the vote is one of several that follow each other. */
  step?: VoteStep;
  /** Set when chat votes on several heroes at once, typing `!{command} 2`. */
  heroes?: OverlayHeroVote[];
};

/** One hero of an "all at once" vote, as the page shows and counts it. */
type OverlayHeroVote = {
  /** The page posts this hero's result under it. */
  id: string;
  heroName: string;
  command: string;
  options: OverlayVoteOption[];
  champion: boolean;
};

/** keep in sync with DEFAULT_LABELS (overlay.js), which holds each label's English. */
type OverlayLabelKey =
  | "rank"
  | "session"
  | "wins"
  | "losses"
  | "kills"
  | "deaths"
  | "assists"
  | "souls"
  | "teamLead"
  | "chatVote"
  | "momentDeath"
  | "momentKill"
  | "momentAssist"
  | "momentMultiKill"
  | "momentMatchStart"
  | "momentMatchEnd"
  | "doubleKill"
  | "tripleKill"
  | "quadKill"
  | "wearing"
  | "currentSkin"
  | "chatsPick"
  | "nextMatch"
  | "nextInHideout"
  | "rankDelta"
  | "inMatch"
  | "level"
  | "even"
  | "hiddenSkin"
  | "defaultLook"
  | "byAuthor"
  | "keepOrSwap"
  | "chatPicked"
  | "chatKept"
  | "nextHeroSkin"
  | "thisHero"
  | "closed"
  | "voteHint"
  | "voteTie"
  | "oneVote"
  | "votes"
  | "noVotes"
  | "voteStep"
  | "voteNext"
  | "voteAllTitle"
  | "voteAllHint";

/** Viewer-facing text in the app's language; `{name}` marks a value the page fills in. */
export type OverlayLabels = Record<OverlayLabelKey, string>;

/** What the overlay page receives. Never carries other players' names or ids. */
export type StreamOverlayState = {
  v: 1;
  phase: OverlayPhase;
  widgets: OverlayWidgets;
  twitchChannel: string | null;
  /** Null while TikTok chat is off. */
  tiktok: { port: number } | null;
  /** Null while off or without a valid session; the session must never be logged. */
  socialStream: SocialStreamTarget | null;
  live: OverlayLive | null;
  skin: SkinCard | null;
  nextSkin: (SkinCard & { timing: NextSkinTiming }) | null;
  rank: OverlayRank | null;
  session: OverlaySession | null;
  vote: OverlayVote | null;
  /** The fullest counts any page reported, by vote id; sent after the close too. */
  voteCounts: CountedVotes;
  /** A skin chat voted in, for the hero now in a match; the page shows it once per id. */
  chatPick: (SkinCard & { id: string }) | null;
  scenes: OverlayScenes;
  layouts: OverlayLayouts;
  theme: OverlayTheme;
  backdrop: OverlayBackdropView;
  test: OverlayTest | null;
  moment: OverlayMoment | null;
  show: OverlayShowConditions;
  labels: OverlayLabels;
};

/** What DMM posts to the editor frame; it carries no token or player data. */
export type EditorConfigMessage = {
  type: "dmm-overlay-config";
  layout: OverlayLayout;
  layouts: OverlayLayouts;
  theme: OverlayTheme;
  widgets: OverlayWidgets;
  /** Marked on the preview, which shows every widget whatever the phase. */
  show: OverlayShowConditions;
  selected: OverlayWidgetId | null;
  /** The sample vote's place in "Heroes in turn", null for one-hero votes. */
  voteStep: VoteStep | null;
  /** The sample vote is on several heroes at once. */
  voteAll: boolean;
  /** The TikTok view: the scene's widget places over the background. */
  tiktok: {
    placements: TikTokPlacements;
    backdrop: OverlayBackdropView;
    /** Where the game capture sits. */
    gameLabel: string;
  } | null;
};

/** The server is up and the links can carry this token. */
export type RunningOverlay = { status: StreamOverlayStatus; token: string };

/** The suggested OBS Browser Source size for a widget on its own, in px. */
export type WidgetSourceSize = { width: number; height: number };

export type OverlaySkin = Pick<
  LocalMod,
  "name" | "author" | "images" | "thumbnailUrl" | "remoteUrl" | "isNSFW"
>;

export type HeroSkinLooks = {
  /** Null is the default look, or a look with no mod behind it. */
  wornId: string | null;
  next: { remoteId: string; timing: NextSkinTiming } | null;
};

export type OverlayBoard = Pick<
  LiveScoreboard,
  "clockSeconds" | "friendly" | "enemy"
>;

export type OverlayInputs = {
  phase: OverlayPhase;
  /** The bridge's board while it describes the match on screen. */
  board: OverlayBoard | null;
  /** The local player's hero. */
  heroKey: string | null;
  worn: OverlaySkin | null;
  next: { skin: OverlaySkin; timing: NextSkinTiming } | null;
  rank: OverlayRank | null;
  session: OverlaySession | null;
  vote: {
    open: OpenVote;
    skins: ReadonlyMap<string, OverlaySkin>;
    step: VoteStep | null;
  } | null;
  voteCounts: CountedVotes;
  widgets: OverlayWidgets;
  scenes: OverlayScenes;
  layouts: OverlayLayouts;
  theme: OverlayTheme;
  backdrop: OverlayBackdrop;
  test: OverlayTest | null;
  moment: OverlayMoment | null;
  show: OverlayShowConditions;
  twitchChannel: string;
  tiktok: StreamTikTok;
  socialStream: StreamSocialStream;
  hiddenSkinLabel: string;
  /** The hero's banked pick when a chat vote chose it. */
  chatPick: { id: string; skin: OverlaySkin } | null;
  labels: OverlayLabels;
};

/** One hero's rows in a vote. */
export type HeroVote = {
  heroKey: string;
  remoteIds: string[];
  /** `remoteIds[0]` is the current skin; its win changes nothing. */
  champion: boolean;
};

/** A vote waiting its turn; with `group`, on several heroes at once, this one first. */
export type QueuedVote = HeroVote & { group?: HeroVote[] };

/**
 * A chat vote DMM has opened; only labels and images leave the app. With
 * `group`, chat votes on several heroes at once, and the top-level hero is the
 * group's first.
 */
export type OpenVote = {
  id: string;
  heroKey: string;
  remoteIds: string[];
  endsAt: number;
  /** `remoteIds[0]` is the current skin; its win changes nothing. */
  champion: boolean;
  /** Brought back after an app restart; its result may come late. */
  restored?: boolean;
  /** "All at once": each hero counts and closes on its own. */
  group?: { heroes: HeroVote[]; done: string[] };
};

export type VoteDecision =
  | { kind: "apply"; remoteId: string }
  | { kind: "keep" }
  | { kind: "ignore" }
  | {
      kind: "reject";
      reason: "expired" | "badOption" | "notNextMatch" | "notASkin";
    };
