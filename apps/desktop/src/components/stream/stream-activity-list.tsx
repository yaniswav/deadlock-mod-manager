import { useTranslation } from "react-i18next";
import { useStreamActivity } from "@/lib/stream-overlay/stream-activity";
import { StreamSection } from "./stream-section";

/** This session's votes and suggestions, newest first. */
export const StreamActivityList = () => {
  const { t, i18n } = useTranslation();
  const log = useStreamActivity((state) => state.log);

  return (
    <StreamSection title={t("streamOverlay.activity.title")}>
      {log.length === 0 ? (
        <p className='text-muted-foreground text-sm'>
          {t("streamOverlay.activity.empty")}
        </p>
      ) : (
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
      )}
    </StreamSection>
  );
};
