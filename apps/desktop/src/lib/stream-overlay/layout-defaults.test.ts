import { describe, expect, it } from "bun:test";
import { DEFAULT_OVERLAY_LAYOUTS } from "./layout-defaults";
import { OVERLAY_JS } from "./overlay-page-chat.test-support";

/** The overlay page's own copy of the defaults, read as JSON. */
const overlayPageLayouts = () => {
  const start = OVERLAY_JS.indexOf("const DEFAULT_LAYOUTS = ");
  const end = OVERLAY_JS.indexOf("};\nconst DEFAULT_THEME", start);
  const literal = OVERLAY_JS.slice(
    start + "const DEFAULT_LAYOUTS = ".length,
    end + 1,
  )
    .replace(/([a-zA-Z]+):/g, '"$1":')
    .replace(/,(\s*})/g, "$1");
  return JSON.parse(literal);
};

describe("DEFAULT_OVERLAY_LAYOUTS", () => {
  it("matches the overlay page's copy", () => {
    expect(overlayPageLayouts()).toEqual(DEFAULT_OVERLAY_LAYOUTS);
  });
});
