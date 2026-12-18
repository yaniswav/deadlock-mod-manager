import { expect, it } from "bun:test";
import { slice } from "./overlay-page-chat.test-support";

interface EditorHarness {
  press: (key: string) => boolean;
  select: (widget: string | null, layout: string) => void;
  place: () => { x: number; y: number; scale: number };
}

/** The editor's keys on one 200x100 widget of a 1000x500 stage. */
const loadEditor = (): EditorHarness => {
  // oxlint-disable-next-line no-new-func
  const build = new Function(`
    const SCALE_STEP = 0.05, SCALE_MIN = 0.5, SCALE_MAX = 2;
    ${slice("const SCALE_KEYS", "\nconst PLACE_THROTTLE_MS")}
    const STAGE_SIZE = { horizontal: [1000, 500], tiktok: [1000, 500] };
    const clamp = (value, min, max) => Math.min(max, Math.max(min, value));
    const widgetSize = () => [200, 100];
    let layout = "horizontal";
    let selected = null;
    const start = { rank: { x: 10, y: 0.3, scale: 1 } };
    const layouts = { horizontal: start, tiktok: start };
    const movePlacement = (widget, next) => { layouts[layout][widget] = next; };
    ${slice("function keepInside(", "\nfunction snapToGrid")}
    ${slice("function rescale(", "\nfunction startEditor")}
    return {
      press: (key) => {
        let handled = false;
        onEditKey({ key, preventDefault: () => { handled = true; } });
        return handled;
      },
      select: (widget, on) => { selected = widget; layout = on; },
      place: () => layouts.horizontal.rank,
    };
  `);
  return build();
};

it("moves the selected widget with the arrow keys, inside the canvas only", () => {
  const editor = loadEditor();
  expect(editor.press("ArrowRight")).toBe(false);
  editor.select("rank", "horizontal");
  editor.press("ArrowRight");
  editor.press("ArrowUp");
  expect(editor.place()).toEqual({ x: 10.5, y: 0, scale: 1 });

  editor.select("rank", "tiktok");
  editor.press("ArrowRight");
  expect(editor.place().x).toBe(10.5);
});
