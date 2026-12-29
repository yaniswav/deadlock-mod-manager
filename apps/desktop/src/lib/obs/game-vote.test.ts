import { describe, expect, it } from "bun:test";
import {
  THEME_FONT_SCALE,
  WIDGET_PANEL_WIDTHS,
} from "@/lib/stream-overlay/constants";
import { PANEL_HEIGHT } from "@/lib/stream-overlay/panel-heights";
import { GAME_VOTE_SIZE, gameVoteSizes, gameVoteSpot } from "./game-vote";

describe("gameVoteSizes", () => {
  for (const fontScale of [THEME_FONT_SCALE.min, 1, THEME_FONT_SCALE.max]) {
    it(`recommends sizes that keep their promise at text size ${fontScale}`, () => {
      const { readable, besideScoreboard } = gameVoteSizes(fontScale);
      const spot = (size: number) => {
        const { x, y, scale } = gameVoteSpot(fontScale, size, 1920, 1080);
        return {
          scale,
          left: x * 19.2,
          bottom: y * 10.8 + PANEL_HEIGHT.vote(fontScale) * scale,
          right: x * 19.2 + WIDGET_PANEL_WIDTHS.vote * scale,
        };
      };

      // Drawn at the size it names, not a smaller one.
      expect(spot(readable).scale).toBe(readable);
      expect(spot(readable).bottom).toBeLessThan(637);
      // The open scoreboard ends at 1587 px on a 1920-wide screen.
      expect(spot(besideScoreboard).left).toBeGreaterThan(1587);
      expect(besideScoreboard).toBeGreaterThanOrEqual(GAME_VOTE_SIZE.min);
      expect(besideScoreboard).toBeLessThan(readable);
      expect(readable).toBeLessThanOrEqual(GAME_VOTE_SIZE.max);
    });
  }
});
