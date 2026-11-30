import { DeadlockHeroes } from "@deadlock-mods/shared";
import { Button } from "@deadlock-mods/ui/components/button";
import { Plus, Unplug } from "@deadlock-mods/ui/icons";
import { useMutation, useQuery } from "@tanstack/react-query";
import { useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { useNavigate } from "react-router";
import { useIsHeroAvailable } from "@/hooks/use-player-stats";
import { groupModsByHero } from "@/lib/mods/hero-mods";
import { filterHiddenNSFWItems } from "@/lib/mods/nsfw-visibility";
import { swappableOwnSkins, useHotSwapStatus } from "@/lib/squads/hot-swap";
import { requestReception } from "@/lib/squads/reception";
import {
  pickStatus,
  wardrobeHeroes,
  wardrobeHeroState,
} from "@/lib/squads/wardrobe";
import { usePersistedStore } from "@/lib/store";
import { WardrobeHeroRail } from "./wardrobe-hero-rail";
import { WardrobeNotice } from "./wardrobe-notice";
import { WardrobePickStatus } from "./wardrobe-pick-status";
import { WardrobeSkinCard } from "./wardrobe-skin-card";
import { WardrobeStage } from "./wardrobe-stage";

type HeroPick = { hero: string; remoteId: string | null };

/** The heroes and their skins, while the game runs with the option on. */
export const WardrobeBoard = () => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const localMods = usePersistedStore((state) => state.localMods);
  const hideNSFW = usePersistedStore((state) => state.nsfwSettings.hideNSFW);
  const hiddenHeroMods = usePersistedStore((state) => state.hiddenHeroMods);
  const profileId = usePersistedStore((state) => state.activeProfileId);
  const ownSkinPicks = usePersistedStore((state) => state.ownSkinPicks);
  const setOwnSkinPick = usePersistedStore((state) => state.setOwnSkinPick);
  const updateModsFilters = usePersistedStore(
    (state) => state.updateModsFilters,
  );
  const hotSwapStatus = useHotSwapStatus((state) => state.status);
  const isHeroAvailable = useIsHeroAvailable();
  const [chosenHero, setChosenHero] = useState<string | null>(null);

  // Same hero keys as the next-match engine: skins only, every listed mod.
  const groups = useMemo(
    () =>
      groupModsByHero(filterHiddenNSFWItems(localMods, hideNSFW) ?? [], {
        includeExtras: false,
        hidden: new Set(Object.keys(hiddenHeroMods)),
      }),
    [localMods, hideNSFW, hiddenHeroMods],
  );
  const heroes = useMemo(
    () =>
      wardrobeHeroes(
        Object.values(DeadlockHeroes).filter(isHeroAvailable),
        new Map(
          [...groups]
            .filter(([, group]) => group.skins.length > 0)
            .map(([hero, group]) => [hero, group.skins.length]),
        ),
      ),
    [groups, isHeroAvailable],
  );
  const picks = useMemo(
    () =>
      new Map(
        ownSkinPicks
          .filter((pick) => pick.profileId === profileId)
          .map((pick) => [pick.heroKey, pick.remoteId]),
      ),
    [ownSkinPicks, profileId],
  );
  const pickedHeroes = useMemo(
    () =>
      new Set(
        [...picks].flatMap(([hero, remoteId]) => {
          const group = groups.get(hero);
          const ids = group?.skins.map((mod) => mod.remoteId) ?? [];
          const installed = group?.activeSkins.map((mod) => mod.remoteId);
          return wardrobeHeroState(ids, installed ?? [], undefined, remoteId)
            .pending
            ? [hero]
            : [];
        }),
      ),
    [picks, groups],
  );

  const hero = chosenHero ?? heroes[0]?.hero ?? null;
  const group = hero ? groups.get(hero) : undefined;
  const skins = useMemo(
    () =>
      [...(group?.skins ?? [])].sort((a, b) => a.name.localeCompare(b.name)),
    [group],
  );
  const skinIds = skins.map((mod) => mod.remoteId);

  const sources = useQuery({
    queryKey: [
      "wardrobe-skins",
      profileId,
      skins.map((mod) => `${mod.remoteId}:${mod.status}`),
    ],
    queryFn: () => swappableOwnSkins(skinIds),
    enabled: skinIds.length > 0,
    retry: false,
    meta: { skipGlobalErrorHandler: true },
  });

  const pick = useMutation({
    mutationFn: async ({ hero: heroKey, remoteId }: HeroPick) => {
      setOwnSkinPick({ profileId, heroKey, remoteId });
      await requestReception("change");
    },
  });

  if (!hero) return null;

  const state = wardrobeHeroState(
    skinIds,
    group?.activeSkins.map((mod) => mod.remoteId) ?? [],
    sources.data,
    picks.get(hero),
  );
  const modById = new Map(skins.map((mod) => [mod.remoteId, mod]));
  const selectedId = state.cards.find((card) => card.selected)?.remoteId;
  const selected = selectedId ? (modById.get(selectedId) ?? null) : null;
  const wearingNow = state.pending
    ? state.cards
        .filter((card) => card.now)
        .map((card) =>
          card.remoteId === null
            ? t("skins.default")
            : (modById.get(card.remoteId)?.name ?? ""),
        )
        .join(", ")
    : null;
  const applying = pick.isPending && pick.variables?.hero === hero;

  const browseSkins = () => {
    updateModsFilters({
      selectedHeroes: [hero],
      selectedCategories: [],
      selectedCategoryKeys: [],
    });
    navigate("/mods");
  };

  return (
    <div className='flex flex-col gap-5'>
      <WardrobeHeroRail
        heroes={heroes}
        onSelect={setChosenHero}
        picked={pickedHeroes}
        selected={hero}
      />
      <WardrobeStage
        hero={hero}
        selected={selected}
        status={
          state.pending && (
            <WardrobePickStatus
              status={pickStatus(hero, hotSwapStatus, applying)}
            />
          )
        }
        wearingNow={wearingNow}
      />
      {sources.isError ? (
        <WardrobeNotice
          description={t("wardrobe.unmounted.description")}
          icon={<Unplug className='h-6 w-6' />}
          title={t("wardrobe.unmounted.title")}
        />
      ) : skins.length === 0 ? (
        <WardrobeNotice
          action={
            <Button icon={<Plus />} onClick={browseSkins}>
              {t("wardrobe.emptyHero.action")}
            </Button>
          }
          description={t("wardrobe.emptyHero.description", { hero })}
          icon={<Plus className='h-6 w-6' />}
          title={t("wardrobe.emptyHero.title", { hero })}
        />
      ) : (
        <div className='grid grid-cols-[repeat(auto-fill,minmax(220px,1fr))] gap-3'>
          {state.cards.map((card) => (
            <WardrobeSkinCard
              card={card}
              hero={hero}
              key={card.remoteId ?? "default"}
              mod={
                card.remoteId === null
                  ? null
                  : (modById.get(card.remoteId) ?? null)
              }
              onPick={() => pick.mutate({ hero, remoteId: card.remoteId })}
            />
          ))}
        </div>
      )}
    </div>
  );
};
