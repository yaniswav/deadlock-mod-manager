import { describe, expect, it } from "bun:test";
import {
  OVERLAY_WIDGET_IDS,
  TIKTOK_COVERED,
  TIKTOK_GAME_TOP,
  WIDGET_PANEL_WIDTHS,
  WIDGET_SOURCE_SIZES,
} from "@/lib/stream-overlay/constants";
import type { OverlayWidgetId } from "@/lib/stream-overlay/types";
import {
  LANDSCAPE_MIN_TEXT,
  type LandscapeSlot,
  landscapeLayout,
} from "./tiktok-layout";

type Box = { x: number; y: number; width: number; height: number };

const overlaps = (a: Box, b: Box) =>
  a.x < b.x + b.width &&
  b.x < a.x + a.width &&
  a.y < b.y + b.height &&
  b.y < a.y + a.height;

const slotOf = (slots: readonly LandscapeSlot[], widget: OverlayWidgetId) => {
  const slot = slots.find((entry) => entry.widget === widget);
  if (!slot) throw new Error(`${widget} not placed`);
  return slot;
};

// The smallest text of each panel in overlay.css at font scale 1: live's
// stat labels, every other panel's eyebrow.
const SMALLEST_CSS_PX = {
  rank: 13,
  session: 13,
  live: 12,
  skin: 13,
  nextSkin: 13,
  vote: 13,
  skinPopup: 13,
} satisfies Record<OverlayWidgetId, number>;

/** The panel's smallest text in px of a 1080-wide canvas. */
const textPx = (slot: LandscapeSlot, cw: number, fontScale = 1) =>
  (SMALLEST_CSS_PX[slot.widget] * fontScale * slot.width * 1080) /
  (WIDGET_PANEL_WIDTHS[slot.widget] * cw);

// The hand-placed layout this one replaced, in text px on 1080x1920.
const HAND_PLACED = {
  live: 12.57,
  skin: 11.82,
  rank: 12.36,
  session: 12.36,
  nextSkin: 15.36,
  vote: 8.86,
  skinPopup: 14.24,
} satisfies Record<OverlayWidgetId, number>;

// What TikTok and the backdrop leave free, worked out apart from the module.
const zones = (cw: number, ch: number) => {
  const gameTop = (ch * TIKTOK_GAME_TOP) / 100;
  // The thickest backdrop rail (night street) is 34 px on a 1080 canvas.
  const rail = (34 * cw) / 1080;
  return {
    topBar: { x: 0, y: 0, width: cw, height: (ch * TIKTOK_COVERED.top) / 100 },
    band: {
      x: 0,
      y: gameTop - rail,
      width: cw,
      height: (cw * 9) / 16 + 2 * rail,
    },
    comments: {
      x: 0,
      y: (ch * TIKTOK_COVERED.bottom) / 100,
      width: cw,
      height: ch,
    },
    buttons: {
      x: (cw * TIKTOK_COVERED.railLeft) / 100,
      y: (ch * TIKTOK_COVERED.railTop) / 100,
      width: cw,
      height: ch,
    },
  };
};

const gutterOf = (a: LandscapeSlot, b: LandscapeSlot) => b.x - (a.x + a.width);

const ABOVE = ["live", "rank", "session"] as const;
const BELOW = ["vote", "skin", "nextSkin"] as const;

describe("landscapeLayout", () => {
  for (const [cw, ch, fontScale] of [
    [1080, 1920, 1],
    [720, 1280, 1],
    [1080, 1920, 0.8],
    [1080, 1920, 1.4],
  ] as const) {
    describe(`${cw}x${ch} at font scale ${fontScale}`, () => {
      const slots = landscapeLayout(cw, ch, fontScale);
      const panels = slots.filter((slot) => slot.widget !== "skinPopup");

      it("places every widget", () => {
        expect(slots.map((slot) => slot.widget).sort()).toEqual(
          [...OVERLAY_WIDGET_IDS].sort(),
        );
      });

      it("never overlaps two panels", () => {
        for (const a of panels)
          for (const b of panels)
            if (a !== b) expect(overlaps(a, b)).toBe(false);
      });

      it("keeps panels inside the canvas, off TikTok's UI and the framed game", () => {
        const free = zones(cw, ch);
        for (const slot of panels) {
          expect(slot.x).toBeGreaterThanOrEqual(0);
          expect(slot.x + slot.width).toBeLessThanOrEqual(cw);
          for (const zone of Object.values(free))
            expect(overlaps(slot, zone)).toBe(false);
        }
      });

      it("keeps every text at or above the readable floor, lowered by a smaller font", () => {
        for (const slot of slots)
          expect(textPx(slot, cw, fontScale)).toBeGreaterThanOrEqual(
            LANDSCAPE_MIN_TEXT * Math.min(1, fontScale) - 1e-9,
          );
      });

      it("never draws a page bigger than its source renders it", () => {
        for (const slot of slots)
          expect(slot.width * (1080 / cw)).toBeLessThanOrEqual(
            WIDGET_SOURCE_SIZES[slot.widget].width + 1e-9,
          );
      });

      it("centers the strip above the game, tops aligned, gutters equal", () => {
        const [live, rank, session] = ABOVE.map((widget) =>
          slotOf(slots, widget),
        );
        expect(cw - (session.x + session.width)).toBeCloseTo(live.x);
        expect(live.x).toBeGreaterThanOrEqual((40 * cw) / 1080 - 1e-9);
        expect(rank.y).toBeCloseTo(live.y);
        expect(session.y).toBeCloseTo(live.y);
        expect(gutterOf(live, rank)).toBeGreaterThan(0);
        expect(gutterOf(rank, session)).toBeCloseTo(gutterOf(live, rank));
      });

      it("lines the strip below up under it with the same gutters, bottoms aligned", () => {
        const [live, rank] = ABOVE.map((widget) => slotOf(slots, widget));
        const [vote, skin, nextSkin] = BELOW.map((widget) =>
          slotOf(slots, widget),
        );
        const gutter = gutterOf(live, rank);
        expect(vote.x).toBeCloseTo(live.x);
        expect(skin.y).toBeCloseTo(vote.y);
        expect(gutterOf(vote, skin)).toBeCloseTo(gutter);
        expect(nextSkin.x).toBeCloseTo(skin.x);
        expect(nextSkin.y - (skin.y + skin.height)).toBeCloseTo(gutter);
        expect(nextSkin.y + nextSkin.height).toBeCloseTo(vote.y + vote.height);
      });

      it("draws the panels sharing a column at one text size", () => {
        expect(textPx(slotOf(slots, "nextSkin"), cw, fontScale)).toBeCloseTo(
          textPx(slotOf(slots, "skin"), cw, fontScale),
        );
      });

      it("centers the !skin popup over the game", () => {
        const popup = slotOf(slots, "skinPopup");
        const gameTop = (ch * TIKTOK_GAME_TOP) / 100;
        expect(popup.x + popup.width / 2).toBeCloseTo(cw / 2);
        expect(popup.y + popup.height / 2).toBeCloseTo(gameTop + (cw * 9) / 32);
      });
    });
  }

  it("fills the strip above the game edge to edge when a panel there has room to grow", () => {
    const slots = landscapeLayout(1080, 1920);
    expect(slotOf(slots, "live").x).toBeCloseTo(40);
    const session = slotOf(slots, "session");
    expect(session.x + session.width).toBeCloseTo(1040);
  });

  it("draws text larger than the hand-placed layout did, but for the vote and next skin", () => {
    const slots = landscapeLayout(1080, 1920);
    for (const slot of slots)
      if (slot.widget !== "vote" && slot.widget !== "nextSkin")
        expect(textPx(slot, 1080)).toBeGreaterThanOrEqual(
          HAND_PLACED[slot.widget],
        );
    // The vote keeps room for a second title line and stays off the rail the
    // hand-placed one overlapped; next skin now matches the current skin.
    expect(textPx(slotOf(slots, "vote"), 1080)).toBeGreaterThanOrEqual(8);
    expect(textPx(slotOf(slots, "nextSkin"), 1080)).toBeGreaterThanOrEqual(
      HAND_PLACED.skin,
    );
  });

  it("makes panels taller, never their text smaller, as the font scale grows", () => {
    const small = landscapeLayout(1080, 1920, 1);
    const big = landscapeLayout(1080, 1920, 1.4);
    for (const widget of ["live", "vote", "rank"] as const) {
      const a = slotOf(small, widget);
      const b = slotOf(big, widget);
      expect(b.height / b.width).toBeGreaterThan(a.height / a.width);
      expect(textPx(b, 1080, 1.4)).toBeGreaterThanOrEqual(textPx(a, 1080, 1));
    }
  });

  it("leaves the vote room for a two-line title", () => {
    const vote = slotOf(landscapeLayout(1080, 1920), "vote");
    // overlay.css at 4 options: 320 fixed px and 63.7 px of one-line text, on a 440 px panel.
    const oneLine = (vote.width * (320 + 63.7)) / 440;
    const titleLine = (vote.width * 26 * 1.1) / 440;
    expect(vote.height).toBeGreaterThanOrEqual(oneLine + titleLine - 1e-9);
  });

  it("scales with the canvas", () => {
    const big = landscapeLayout(1080, 1920);
    const small = landscapeLayout(720, 1280);
    small.forEach((slot, i) => {
      expect(slot.widget).toBe(big[i].widget);
      for (const key of ["x", "y", "width", "height"] as const)
        expect(slot[key]).toBeCloseTo((big[i][key] * 2) / 3);
    });
  });

  it("leaves out what a too-short canvas cannot draw readably, lowest priority first", () => {
    const placed = landscapeLayout(1080, 1500).map((slot) => slot.widget);
    expect(placed).toContain("live");
    expect(placed).not.toContain("nextSkin");
    expect(placed).not.toContain("vote");
  });

  it("is deterministic", () => {
    expect(landscapeLayout(1080, 1920, 1.2)).toEqual(
      landscapeLayout(1080, 1920, 1.2),
    );
  });
});
