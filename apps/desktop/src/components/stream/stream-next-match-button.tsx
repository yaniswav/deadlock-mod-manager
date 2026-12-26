import { Button } from "@deadlock-mods/ui/components/button";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { NextMatchConfirmation } from "@/components/wardrobe/next-match-confirmation";

/** Turns next-match skins on without leaving the page, behind their usual warning. */
export const StreamNextMatchButton = () => {
  const { t } = useTranslation();
  const [confirming, setConfirming] = useState(false);
  return (
    <>
      <Button onClick={() => setConfirming(true)} size='sm' variant='outline'>
        {t("streamOverlay.vote.missing.nextMatchTurnOn")}
      </Button>
      <NextMatchConfirmation onOpenChange={setConfirming} open={confirming} />
    </>
  );
};
