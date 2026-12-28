import type { ObsSceneSwitching } from "@/lib/obs/obs-scenes";
import type { OverlayScenes } from "./types";

/** False when a switch is sure to fail, null when DMM can't tell. */
export const sceneSwitchingWorks = (
  names: OverlayScenes,
  { scenes, canSwitch }: ObsSceneSwitching,
): boolean | null =>
  Object.values(names).every((name) => name === "" || scenes.includes(name)) &&
  canSwitch;
