import {
  addSquadPickInputSchema,
  MAX_PICK_NOTE_LENGTH,
  type Squad,
} from "@deadlock-mods/shared";
import { Button } from "@deadlock-mods/ui/components/button";
import { Input } from "@deadlock-mods/ui/components/input";
import { Label } from "@deadlock-mods/ui/components/label";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useId, useState } from "react";
import { useTranslation } from "react-i18next";
import { getMod } from "@/lib/api-client";
import { parseGameBananaReference } from "@/lib/mod-interchange";
import { modDetailQueryKey } from "@/lib/mods/mod-query-cache";
import { STALE_TIME_API } from "@/lib/query-constants";
import { useAddSquadPick } from "@/lib/squads/use-squads";

type SquadPickAddFormProps = {
  serverOrigin: string;
  squad: Squad;
};

export const SquadPickAddForm = ({
  serverOrigin,
  squad,
}: SquadPickAddFormProps) => {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const linkId = useId();
  const noteId = useId();
  const add = useAddSquadPick(serverOrigin, squad.id);
  const resolve = useMutation({
    mutationFn: (remoteId: string) =>
      queryClient.fetchQuery({
        queryKey: modDetailQueryKey(remoteId),
        queryFn: () => getMod(remoteId),
        staleTime: STALE_TIME_API,
      }),
    meta: { skipGlobalErrorHandler: true },
  });
  const [link, setLink] = useState("");
  const [note, setNote] = useState("");

  const input = addSquadPickInputSchema.safeParse({
    remoteId: parseGameBananaReference(link),
    note: note.trim() || null,
  });
  const alreadyAdded =
    input.success &&
    (squad.picks ?? []).some((pick) => pick.remoteId === input.data.remoteId);
  const problem =
    link.trim() !== "" && !input.success
      ? "invalidLink"
      : alreadyAdded
        ? "alreadyAdded"
        : resolve.isError
          ? "notFound"
          : resolve.data?.downloadable === false
            ? "unavailable"
            : null;

  return (
    <form
      className='flex flex-col gap-2'
      onSubmit={(event) => {
        event.preventDefault();
        if (!input.success || alreadyAdded) return;
        const pick = input.data;
        resolve.mutate(pick.remoteId, {
          onSuccess: (mod) => {
            if (!mod.downloadable) return;
            add.mutate(pick, {
              onSuccess: () => {
                setLink("");
                setNote("");
                resolve.reset();
              },
            });
          },
        });
      }}>
      <div className='grid gap-2 sm:grid-cols-2'>
        <div className='space-y-1'>
          <Label htmlFor={linkId}>{t("squads.picks.link")}</Label>
          <Input
            autoComplete='off'
            id={linkId}
            onChange={(event) => {
              setLink(event.target.value);
              resolve.reset();
            }}
            spellCheck={false}
            value={link}
          />
        </div>
        <div className='space-y-1'>
          <Label htmlFor={noteId}>{t("squads.picks.note")}</Label>
          <Input
            autoComplete='off'
            id={noteId}
            maxLength={MAX_PICK_NOTE_LENGTH}
            onChange={(event) => setNote(event.target.value)}
            value={note}
          />
        </div>
      </div>
      <div className='flex flex-wrap items-center justify-between gap-2'>
        <p className='text-muted-foreground text-xs'>
          {problem && t(`squads.picks.${problem}`)}
        </p>
        <Button
          disabled={
            !input.success || alreadyAdded || resolve.isPending || add.isPending
          }
          size='sm'
          type='submit'>
          {t("squads.picks.add")}
        </Button>
      </div>
    </form>
  );
};
