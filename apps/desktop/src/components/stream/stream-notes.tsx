import { useTranslation } from "react-i18next";
import { StreamSection } from "./stream-section";
import { StreamTestEvents } from "./stream-test-events";

export const StreamNotes = () => {
  const { t } = useTranslation();
  return (
    <div className='flex flex-col gap-4'>
      <StreamSection title={t("streamOverlay.notes.title")}>
        <ul className='list-disc space-y-1 pl-5 text-muted-foreground text-sm'>
          <li>{t("streamOverlay.notes.bridge")}</li>
          <li>{t("streamOverlay.notes.obsPermission")}</li>
          <li>{t("streamOverlay.notes.local")}</li>
        </ul>
      </StreamSection>
      <StreamTestEvents />
    </div>
  );
};
