import {
  AlertDialog,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@deadlock-mods/ui/components/alert-dialog";
import { Button } from "@deadlock-mods/ui/components/button";
import { openUrl } from "@tauri-apps/plugin-opener";
import { exit } from "@tauri-apps/plugin-process";
import { useTranslation } from "react-i18next";

const OFFICIAL_SITE = "https://deadlockmods.app";
// Only the Squads test build sets its own issue tracker.
const isTestBuild = Boolean(import.meta.env.VITE_ISSUES_REPO);

/** Blocks every start of the Squads test build until the user moves back to the official app. */
export const TestBuildEndedDialog = () => {
  const { t } = useTranslation();
  return (
    <AlertDialog open={isTestBuild}>
      <AlertDialogContent
        className='sm:max-w-xl'
        onEscapeKeyDown={(event) => event.preventDefault()}>
        <AlertDialogHeader>
          <AlertDialogTitle className='text-2xl'>
            {t("testBuildEnded.title")}
          </AlertDialogTitle>
          <AlertDialogDescription className='space-y-3 text-base'>
            <span className='block'>{t("testBuildEnded.thanks")}</span>
            <span className='block'>{t("testBuildEnded.move")}</span>
            <span className='block'>{t("testBuildEnded.squads")}</span>
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <Button onClick={() => void exit(0)} variant='outline'>
            {t("testBuildEnded.quit")}
          </Button>
          <Button onClick={() => void openUrl(OFFICIAL_SITE)}>
            {t("testBuildEnded.getOfficial")}
          </Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
};
