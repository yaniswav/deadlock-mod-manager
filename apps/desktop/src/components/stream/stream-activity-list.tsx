import { useTranslation } from "react-i18next";
import { useStreamActivity } from "@/lib/stream-overlay/stream-activity";
import { StreamSection } from "./stream-section";

const timeOf = (at: number) =>
  new Date(at).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });

/** This session's votes and suggestions, newest first. */
export const StreamActivityList = () => {
  const { t } = useTranslation();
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
            <li className='flex gap-3' key={`${entry.at}-${entry.kind}`}>
              <span className='shrink-0 text-muted-foreground tabular-nums'>
                {timeOf(entry.at)}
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
