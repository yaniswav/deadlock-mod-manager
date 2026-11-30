import { beforeEach, describe, expect, it } from "bun:test";
import { useWardrobeDialog } from "./wardrobe-dialog";

describe("wardrobe dialog", () => {
  beforeEach(() => useWardrobeDialog.setState({ open: false, opener: null }));

  it("opens once and closes", () => {
    const { show, hide } = useWardrobeDialog.getState();

    show();
    show();
    expect(useWardrobeDialog.getState()).toMatchObject({
      open: true,
      opener: null,
    });

    hide();
    expect(useWardrobeDialog.getState().open).toBe(false);
  });
});
