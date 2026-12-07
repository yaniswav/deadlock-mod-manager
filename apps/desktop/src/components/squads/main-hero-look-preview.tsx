import {
  HoverCard,
  HoverCardContent,
  HoverCardTrigger,
} from "@deadlock-mods/ui/components/hover-card";
import { type ReactNode, useState } from "react";
import { useTranslation } from "react-i18next";
import { PreviewSurface } from "@/components/skins/skin-preview-panel";
import { WardrobeLookImage } from "@/components/wardrobe/wardrobe-look-image";
import { useSkinModelPreview } from "@/hooks/use-skin-model-preview";
import type { WardrobeSkin } from "@/lib/squads/wardrobe";
import { usePersistedStore } from "@/lib/store";
import { cn } from "@/lib/utils";

type MainHeroLookPreviewProps = {
  hero: string;
  skin: WardrobeSkin | null;
  /** The thumbnail that opens the preview after a pause. */
  children: ReactNode;
};

const ModelPreview = ({
  hero,
  skin,
}: Omit<MainHeroLookPreviewProps, "children">) => {
  const { t } = useTranslation();
  const mod = usePersistedStore(
    (state) =>
      state.localMods.find((local) => local.remoteId === skin?.remoteId) ??
      null,
  );
  const preview = useSkinModelPreview(hero, mod);
  return (
    <PreviewSurface
      hero={hero}
      label={skin?.name ?? t("skins.preview.defaultLabel", { hero })}
      preview={preview}
    />
  );
};

/** A larger look at the shared skin: the 3D model when the Foundry preview is on, else its picture. */
export const MainHeroLookPreview = ({
  hero,
  skin,
  children,
}: MainHeroLookPreviewProps) => {
  const { t } = useTranslation();
  const show3d = usePersistedStore((state) => state.foundry3dPreviewEnabled);
  const [open, setOpen] = useState(false);

  return (
    <HoverCard
      closeDelay={100}
      onOpenChange={setOpen}
      open={open}
      openDelay={600}>
      {/* A press means the user wants the menu, not the preview. */}
      <HoverCardTrigger asChild onPointerDown={() => setOpen(false)}>
        {children}
      </HoverCardTrigger>
      <HoverCardContent
        className={cn(
          "flex flex-col overflow-hidden p-0",
          show3d ? "w-[440px]" : "w-72",
        )}
        collisionPadding={16}
        side='right'>
        <div
          className={cn(
            "relative flex items-center justify-center overflow-hidden bg-gradient-to-b from-muted/40 to-background",
            show3d ? "h-[560px]" : "h-96",
          )}>
          {show3d ? (
            <ModelPreview hero={hero} skin={skin} />
          ) : (
            <WardrobeLookImage defaultArt='card' hero={hero} mod={skin} />
          )}
        </div>
        <div className='flex flex-col gap-0.5 border-t px-3 py-2'>
          <span className='font-semibold text-sm'>{hero}</span>
          <span className='truncate text-muted-foreground text-xs'>
            {skin?.name ?? t("squads.heroes.mains.defaultLook")}
          </span>
        </div>
      </HoverCardContent>
    </HoverCard>
  );
};
