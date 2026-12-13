import { z } from "zod";
import { create } from "zustand";
import type { SmartBuildResult } from "@/hooks/use-smart-build";
import type { BuildPick } from "@/lib/smart-builds/recommend";

/**
 * Development-only variants layered on the Live tab and Hub fixtures, one per
 * group, so the companion and squad views can be checked without a game.
 */
export const DEV_EXTRAS = [
  "build:noOrder",
  "build:removedItem",
  "enemy:unknown",
  "friends:none",
  "friends:mixed",
  "friends:party",
  "steam:invite",
] as const;
export type DevExtra = (typeof DEV_EXTRAS)[number];

const STORAGE_KEY = "dmm:dev-extras";
const REMOVED_ITEM_ID = 1;

const isExtra = (value: string): value is DevExtra =>
  DEV_EXTRAS.some((extra) => extra === value);

const groupOf = (extra: DevExtra) => extra.split(":")[0];

/** Adds the extra, replacing any other of its group, or takes it back. */
export const toggleExtra = (
  extras: readonly DevExtra[],
  extra: DevExtra,
): DevExtra[] =>
  extras.includes(extra)
    ? extras.filter((other) => other !== extra)
    : [...extras.filter((other) => groupOf(other) !== groupOf(extra)), extra];

const storedExtras = (): DevExtra[] => {
  if (!import.meta.env.DEV) return [];
  const parsed = z
    .array(z.string())
    .safeParse(JSON.parse(localStorage.getItem(STORAGE_KEY) ?? "[]"));
  return parsed.success ? parsed.data.filter(isExtra) : [];
};

interface DevExtrasState {
  extras: DevExtra[];
  toggle: (extra: DevExtra) => void;
}

// Pure, so a release build, where nothing reads it, drops this module.
export const useDevExtras = /* @__PURE__ */ create<DevExtrasState>((set) => ({
  extras: storedExtras(),
  toggle: (extra) =>
    set((state) => {
      const extras = toggleExtra(state.extras, extra);
      localStorage.setItem(STORAGE_KEY, JSON.stringify(extras));
      return { extras };
    }),
}));

const applyBuildExtra = (
  pick: BuildPick,
  extras: readonly DevExtra[],
): BuildPick => {
  const categories = pick.build.hero_build.details.mod_categories;
  const next = extras.includes("build:noOrder")
    ? categories.map(({ mods }) => ({ name: "Optional", mods }))
    : categories.map((category, index) =>
        index === 0
          ? {
              ...category,
              mods: [{ ability_id: REMOVED_ITEM_ID }, ...category.mods],
            }
          : category,
      );
  return {
    ...pick,
    build: {
      ...pick.build,
      hero_build: {
        ...pick.build.hero_build,
        details: { ...pick.build.hero_build.details, mod_categories: next },
      },
    },
  };
};

/** The advice with every build reshaped by the picked build extra. */
export const withDevBuild = (
  result: SmartBuildResult,
  extras: readonly DevExtra[],
): SmartBuildResult => {
  if (!extras.some((extra) => groupOf(extra) === "build")) return result;
  const ranked = result.ranked.map((pick) => applyBuildExtra(pick, extras));
  return { ...result, ranked, pick: ranked[0] ?? null };
};

/** The picked extras; callers swap it for an empty list outside dev builds. */
export const useDevExtrasList = (): readonly DevExtra[] =>
  useDevExtras((state) => state.extras);
