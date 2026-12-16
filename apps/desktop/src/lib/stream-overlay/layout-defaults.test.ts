import { describe, expect, it } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { DEFAULT_OVERLAY_LAYOUTS } from "./layout-defaults";

const OVERLAY_JS = join(
  import.meta.dir,
  "../../../src-tauri/src/stream_overlay/page/overlay.js",
);

/** The overlay page's own copy of the defaults, read as JSON. */
const overlayPageLayouts = () => {
  const source = readFileSync(OVERLAY_JS, "utf8");
  const start = source.indexOf("const DEFAULT_LAYOUTS = ");
  const end = source.indexOf("};\nconst DEFAULT_THEME", start);
  const literal = source
    .slice(start + "const DEFAULT_LAYOUTS = ".length, end + 1)
    .replace(/([a-zA-Z]+):/g, '"$1":')
    .replace(/,(\s*})/g, "$1");
  return JSON.parse(literal);
};

describe("DEFAULT_OVERLAY_LAYOUTS", () => {
  it("matches the overlay page's copy", () => {
    expect(overlayPageLayouts()).toEqual(DEFAULT_OVERLAY_LAYOUTS);
  });
});
