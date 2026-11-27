import { useTranslation } from "react-i18next";
import Section from "@/components/settings/section";
import { usePersistedStore } from "@/lib/store";
import { FriendOverrides } from "./friend-overrides";
import { RefusedSkins } from "./refused-skins";

type AdvancedExceptionsProps = {
  serverOrigin: string;
  signedIn: boolean;
};

export const AdvancedExceptions = ({
  serverOrigin,
  signedIn,
}: AdvancedExceptionsProps) => {
  const { t } = useTranslation();
  const receptionDefault = usePersistedStore((state) => state.receptionDefault);

  return (
    <Section
      description={t("squads.advanced.exceptionsDescription")}
      innerClassName='flex flex-col gap-4'
      title={t("squads.advanced.exceptions")}>
      {signedIn && receptionDefault !== null && (
        <FriendOverrides serverOrigin={serverOrigin} />
      )}
      <RefusedSkins />
    </Section>
  );
};
