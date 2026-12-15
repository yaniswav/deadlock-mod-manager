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

export type OverlayFont = "sans" | "serif" | "mono";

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

export type OverlayVote = {
  id: string;
  heroName: string;
  /** Unix ms. */
  endsAt: number;
  options: OverlayVoteOption[];
};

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
  scenes: OverlayScenes;
  layouts: OverlayLayouts;
  theme: OverlayTheme;
};

/** What DMM posts to the editor frame; it carries no token or player data. */
export type EditorConfigMessage = {
  type: "dmm-overlay-config";
  layout: OverlayLayout;
  layouts: OverlayLayouts;
  theme: OverlayTheme;
  widgets: OverlayWidgets;
  selected: OverlayWidgetId | null;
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
  vote: { open: OpenVote; skins: ReadonlyMap<string, OverlaySkin> } | null;
  widgets: OverlayWidgets;
  scenes: OverlayScenes;
  layouts: OverlayLayouts;
  theme: OverlayTheme;
  twitchChannel: string;
  tiktok: StreamTikTok;
  socialStream: StreamSocialStream;
  hiddenSkinLabel: string;
};

/** A chat vote DMM has opened; only labels and images leave the app. */
export type OpenVote = {
  id: string;
  heroKey: string;
  remoteIds: string[];
  endsAt: number;
};

export type VoteDecision =
  | { kind: "apply"; remoteId: string }
  | { kind: "ignore" }
  | {
      kind: "reject";
      reason: "expired" | "badOption" | "notNextMatch" | "notASkin";
    };
