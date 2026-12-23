import { Button } from "@deadlock-mods/ui/components/button";
import { useTranslation } from "react-i18next";
import AuthModal from "@/components/user/auth-modal";
import { useAuth } from "@/hooks/use-auth";
import { usePersistedStore } from "@/lib/store";
import { dmmSquadsOrigin } from "@/lib/sync/dmm-squads-backend";

const BUTTON_CLASS = "h-[33px] px-3.5 font-semibold text-sm leading-[17px]";

export const SquadsIntroSignIn = () => {
  const { t } = useTranslation();
  const { isAuthenticated } = useAuth();
  const setSyncServerUrl = usePersistedStore((state) => state.setSyncServerUrl);
  const chooseDmmServer = () => setSyncServerUrl(dmmSquadsOrigin());

  // Signed in elsewhere in the app, so AuthModal would show nothing.
  if (isAuthenticated) {
    return (
      <Button className={BUTTON_CLASS} onClick={chooseDmmServer} size='sm'>
        {t("friends.squads.use")}
      </Button>
    );
  }

  return (
    <AuthModal
      label={t("squads.onboarding.intro.signIn")}
      onSignInStart={chooseDmmServer}
      className={BUTTON_CLASS}
      prominent
    />
  );
};
