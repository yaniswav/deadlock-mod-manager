import { Label } from "@deadlock-mods/ui/components/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@deadlock-mods/ui/components/select";
import { useId } from "react";
import { useTranslation } from "react-i18next";
import { usePersistedStore } from "@/lib/store";
import {
  isReceptionMode,
  RECEPTION_MODES,
  selectMemberReception,
} from "@/lib/store/slices/sync-server";

type MemberReceptionSelectProps = {
  squadId: string;
  steamId: string;
};

export const MemberReceptionSelect = ({
  squadId,
  steamId,
}: MemberReceptionSelectProps) => {
  const { t } = useTranslation();
  const id = useId();
  const mode = usePersistedStore((state) =>
    selectMemberReception(state, squadId, steamId),
  );
  const setMemberReception = usePersistedStore(
    (state) => state.setMemberReception,
  );

  return (
    <div className='flex items-center gap-2'>
      <Label className='text-muted-foreground text-xs' htmlFor={id}>
        {t("squads.member.reception")}
      </Label>
      <Select
        onValueChange={(value) => {
          if (isReceptionMode(value))
            setMemberReception(squadId, steamId, value);
        }}
        value={mode}>
        <SelectTrigger className='h-8 w-44 normal-case' id={id}>
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {RECEPTION_MODES.map((option) => (
            <SelectItem key={option} value={option}>
              {t(`squads.member.receptionOptions.${option}`)}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );
};
