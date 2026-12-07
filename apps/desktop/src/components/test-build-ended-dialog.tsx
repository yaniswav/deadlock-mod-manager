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
import { useState } from "react";
import { useTranslation } from "react-i18next";

const OFFICIAL_SITE = "https://deadlockmods.app";
// Only the Squads test build sets its own issue tracker.
const isTestBuild = Boolean(import.meta.env.VITE_ISSUES_REPO);

/** Tells every start of the Squads test build to move back to the official app. */
export const TestBuildEndedDialog = () => {
  const { t } = useTranslation();
  const [open, setOpen] = useState(isTestBuild);
  return (
    <AlertDialog onOpenChange={setOpen} open={open}>
      <AlertDialogContent className='sm:max-w-xl'>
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
          <Button onClick={() => setOpen(false)} variant='outline'>
            {t("testBuildEnded.later")}
          </Button>
          <Button onClick={() => void openUrl(OFFICIAL_SITE)}>
            {t("testBuildEnded.getOfficial")}
          </Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
};
