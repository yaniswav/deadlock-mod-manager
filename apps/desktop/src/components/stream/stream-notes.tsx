import { useTranslation } from "react-i18next";

export const StreamNotes = () => {
  const { t } = useTranslation();
  return (
    <ul className='list-disc space-y-1 pl-5 text-muted-foreground text-sm'>
      <li>{t("streamOverlay.notes.bridge")}</li>
      <li>{t("streamOverlay.notes.obsPermission")}</li>
      <li>{t("streamOverlay.notes.local")}</li>
    </ul>
  );
};
