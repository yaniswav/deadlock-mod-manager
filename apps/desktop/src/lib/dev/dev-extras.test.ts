import { describe, expect, it } from "bun:test";
import { readyResult } from "@/components/companion/test-fixtures";
import { nextBuy } from "@/lib/smart-builds/next-buy";
import { purchaseOrder } from "@/lib/smart-builds/purchase-order";
import { toggleExtra, withDevBuild } from "./dev-extras";

describe("toggleExtra", () => {
  it("adds an extra and takes it back", () => {
    expect(toggleExtra([], "enemy:unknown")).toEqual(["enemy:unknown"]);
    expect(toggleExtra(["enemy:unknown"], "enemy:unknown")).toEqual([]);
  });

  it("keeps one extra per group", () => {
    expect(
      toggleExtra(["friends:mixed", "enemy:unknown"], "friends:party"),
    ).toEqual(["enemy:unknown", "friends:party"]);
  });
});

describe("withDevBuild", () => {
  it("leaves the advice alone without a build extra", () => {
    expect(withDevBuild(readyResult, [])).toBe(readyResult);
  });

  it("makes every build fall back to the author's categories", () => {
    const result = withDevBuild(readyResult, ["build:noOrder"]);
    if (!result.pick) throw new Error("expected a pick");
    expect(result.ranked[0]).toBe(result.pick);
    expect(purchaseOrder(result.pick.build, []).kind).toBe("category");
  });

  it("puts an item the shop no longer sells first", () => {
    const result = withDevBuild(readyResult, ["build:removedItem"]);
    if (!result.pick) throw new Error("expected a pick");
    const plan = purchaseOrder(result.pick.build, []);
    if (plan.kind !== "ordered") throw new Error("expected an ordered plan");
    expect(plan.itemIds[0]).toBe(1);
    expect(nextBuy(plan, new Set(), null, new Map(), [])).toBeNull();
  });
});
