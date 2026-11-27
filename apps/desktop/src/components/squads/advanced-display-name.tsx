import {
  displayNameSchema,
  MAX_DISPLAY_NAME_LENGTH,
} from "@deadlock-mods/shared";
import { Button } from "@deadlock-mods/ui/components/button";
import { Input } from "@deadlock-mods/ui/components/input";
import { Label } from "@deadlock-mods/ui/components/label";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import Section from "@/components/settings/section";
import { useUpdateDisplayName } from "@/lib/squads/use-squads";
import { usePersistedStore } from "@/lib/store";

const NAME_INPUT_ID = "squads-display-name";
const NAME_DESCRIPTION_ID = "squads-display-name-description";

export const AdvancedDisplayName = ({
  serverOrigin,
}: {
  serverOrigin: string;
}) => {
  const { t } = useTranslation();
  const sent = usePersistedStore((state) => state.syncDisplayName);
  const update = useUpdateDisplayName(serverOrigin);
  const [draft, setDraft] = useState<string | null>(null);
  const value = draft ?? sent ?? "";
  const name = displayNameSchema.safeParse(value);

  return (
    <Section
      innerClassName='flex flex-col gap-2'
      title={t("squads.advanced.profile")}>
      <Label className='font-bold text-sm' htmlFor={NAME_INPUT_ID}>
        {t("squads.advanced.displayName")}
      </Label>
      <p className='text-muted-foreground text-sm' id={NAME_DESCRIPTION_ID}>
        {t("squads.advanced.displayNameDescription")}
      </p>
      <form
        className='flex gap-2'
        onSubmit={(event) => {
          event.preventDefault();
          if (!name.success) return;
          update.mutate(name.data, { onSuccess: () => setDraft(null) });
        }}>
        <Input
          aria-describedby={NAME_DESCRIPTION_ID}
          autoComplete='off'
          id={NAME_INPUT_ID}
          maxLength={MAX_DISPLAY_NAME_LENGTH}
          onChange={(event) => setDraft(event.target.value)}
          value={value}
        />
        <Button
          disabled={!name.success || name.data === sent || update.isPending}
          type='submit'
          variant='outline'>
          {t("squads.advanced.saveName")}
        </Button>
      </form>
    </Section>
  );
};
