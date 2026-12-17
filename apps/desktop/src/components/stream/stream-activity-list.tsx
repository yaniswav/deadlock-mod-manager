import { useTranslation } from "react-i18next";
import { useStreamActivity } from "@/lib/stream-overlay/stream-activity";
import { StreamSection } from "./stream-section";

/** This session's votes and suggestions, newest first. */
export const StreamActivityList = () => {
  const { t, i18n } = useTranslation();
  const log = useStreamActivity((state) => state.log);

  if (log.length === 0) {
    return (
      <p className='rounded-lg border bg-card px-4 py-2 text-sm'>
        <span className='font-semibold'>
          {t("streamOverlay.activity.title")}
        </span>{" "}
        <span className='text-muted-foreground'>
          {t("streamOverlay.activity.empty")}
        </span>
      </p>
    );
  }

  return (
    <StreamSection title={t("streamOverlay.activity.title")}>
      <ol className='space-y-1.5 text-sm'>
        {log.map((entry) => (
          <li className='flex gap-3' key={entry.id}>
            <span className='shrink-0 text-muted-foreground tabular-nums'>
              {new Date(entry.at).toLocaleTimeString(i18n.language, {
                hour: "2-digit",
                minute: "2-digit",
              })}
            </span>
            <span className='min-w-0'>
              {t(
                `streamOverlay.activity.${entry.kind === "voteStarted" && entry.auto ? "voteAuto" : entry.kind}`,
                entry,
              )}
            </span>
          </li>
        ))}
      </ol>
    </StreamSection>
  );
};
