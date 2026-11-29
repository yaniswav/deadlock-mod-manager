import type { ModDto } from "@deadlock-mods/shared";
import {
  Command,
  CommandEmpty,
  CommandInput,
  CommandItem,
  CommandList,
} from "@deadlock-mods/ui/components/command";
import { skipToken, useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { useDebouncedValue } from "@/hooks/use-debounced-value";
import { queryGameBananaCatalog } from "@/lib/gamebanana-catalog";
import { MODS_LIST_QUERY_KEY } from "@/lib/mods/mod-query-cache";
import { STALE_TIME_API } from "@/lib/query-constants";
import {
  parsePickQuery,
  pickableResults,
  pickSearchQuery,
} from "@/lib/squads/pick-search";
import { usePersistedStore } from "@/lib/store";
import { SquadPickResult } from "./squad-pick-result";

const SEARCH_DEBOUNCE_MS = 300;

type SquadPickSearchProps = {
  value: string;
  chosen: boolean;
  onValueChange: (value: string) => void;
  onChoose: (mod: ModDto) => void;
};

export const SquadPickSearch = ({
  value,
  chosen,
  onValueChange,
  onChoose,
}: SquadPickSearchProps) => {
  const { t } = useTranslation();
  const hideNsfw = usePersistedStore((state) => state.nsfwSettings.hideNSFW);
  const [dismissed, setDismissed] = useState(false);
  const query = parsePickQuery(value);
  const searchText = useDebouncedValue(
    query.kind === "search" && !chosen ? query.text : null,
    SEARCH_DEBOUNCE_MS,
  );
  const search = useQuery({
    queryKey: [
      ...MODS_LIST_QUERY_KEY,
      "squad-pick-search",
      searchText,
      hideNsfw,
    ],
    queryFn: searchText
      ? () => queryGameBananaCatalog(pickSearchQuery(searchText, hideNsfw))
      : skipToken,
    staleTime: STALE_TIME_API,
    meta: { skipGlobalErrorHandler: true },
  });
  const results = pickableResults(search.data?.items ?? []);
  const listOpen = query.kind === "search" && !chosen && !dismissed;
  const settled =
    query.kind === "search" && searchText === query.text && !search.isFetching;

  return (
    <Command
      className='relative overflow-visible rounded-md border bg-transparent [&_[cmdk-input-wrapper]]:border-b-0'
      label={t("squads.picks.search")}
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) {
          setDismissed(true);
        }
      }}
      shouldFilter={false}
      vimBindings={false}>
      <CommandInput
        onKeyDown={(event) => {
          // cmdk would turn Home and End into list jumps; keep them as caret moves.
          if (event.key === "Home" || event.key === "End") {
            event.stopPropagation();
          }
          if (event.key === "ArrowDown") setDismissed(false);
          if (event.key === "Escape" && listOpen) {
            event.preventDefault();
            setDismissed(true);
          }
          // cmdk swallows Enter, so submit the form ourselves when no list is showing.
          if (event.key === "Enter" && !listOpen) {
            event.preventDefault();
            event.currentTarget.form?.requestSubmit();
          }
        }}
        onValueChange={(next) => {
          setDismissed(false);
          onValueChange(next);
        }}
        value={value}
      />
      {listOpen && (
        <CommandList
          className='absolute top-full z-50 mt-1 w-full rounded-md border bg-popover p-1 shadow-md'
          onMouseDown={(event) => event.preventDefault()}>
          <CommandEmpty>
            {settled
              ? t("squads.picks.noResults")
              : t("squads.picks.searching")}
          </CommandEmpty>
          {results.map((mod) => (
            <CommandItem
              key={mod.remoteId}
              onSelect={() => onChoose(mod)}
              value={mod.remoteId}>
              <SquadPickResult mod={mod} />
            </CommandItem>
          ))}
        </CommandList>
      )}
    </Command>
  );
};
