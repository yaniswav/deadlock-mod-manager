import { create } from "zustand";
import type { SessionReport } from "./types";

export const useRecentCrashReport = create<{ report: SessionReport | null }>(
  () => ({ report: null }),
);

export function setRecentCrashReport(report: SessionReport | null) {
  useRecentCrashReport.setState({ report });
}

/** The last session that ended while the app ran, for the hub's recap. Gone on restart. */
export const useLastSession = create<{ report: SessionReport | null }>(() => ({
  report: null,
}));
