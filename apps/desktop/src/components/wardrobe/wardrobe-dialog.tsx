import { Button } from "@deadlock-mods/ui/components/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@deadlock-mods/ui/components/dialog";
import { FlaskConical, Gamepad2, Shirt } from "@deadlock-mods/ui/icons";
import { useEffect, useRef } from "react";
import { useTranslation } from "react-i18next";
import { useLocation, useNavigate } from "react-router";
import { useGameRunning } from "@/hooks/use-mod-health";
import { HOT_SWAP_TOGGLE_ID } from "@/lib/squads/hot-swap-toggle";
import { usePersistedStore } from "@/lib/store";
import { cn } from "@/lib/utils";
import { useWardrobeDialog } from "@/lib/wardrobe-dialog";
import { WardrobeBoard } from "./wardrobe-board";
import { WardrobeNotice } from "./wardrobe-notice";

type Blocked = "off" | "closed";

const WardrobeBlocked = ({ reason }: { reason: Blocked }) => {
  const { t } = useTranslation();
  const navigate = useNavigate();

  return reason === "off" ? (
    <WardrobeNotice
      action={
        <Button
          onClick={() => navigate(`/squads#${HOT_SWAP_TOGGLE_ID}`)}
          variant='outline'>
          {t("wardrobe.off.action")}
        </Button>
      }
      description={t("wardrobe.off.description")}
      icon={<FlaskConical className='h-6 w-6' />}
      title={t("wardrobe.off.title")}
    />
  ) : (
    <WardrobeNotice
      action={
        <Button onClick={() => navigate("/my-mods")} variant='outline'>
          {t("wardrobe.closed.action")}
        </Button>
      }
      description={t("wardrobe.closed.description")}
      icon={<Gamepad2 className='h-6 w-6' />}
      title={t("wardrobe.closed.title")}
    />
  );
};

/** The wardrobe pop-up; picks save as they are made, so it only closes. */
export const WardrobeDialog = () => {
  const { t } = useTranslation();
  const open = useWardrobeDialog((s) => s.open);
  const opener = useWardrobeDialog((s) => s.opener);
  const hide = useWardrobeDialog((s) => s.hide);
  const enabled = usePersistedStore((state) => state.hotSwapEnabled);
  const gameRunning = useGameRunning();
  const blocked: Blocked | null = !enabled
    ? "off"
    : gameRunning
      ? null
      : "closed";
  const { key } = useLocation();
  const leftPage = useRef(false);

  // Any way to another page (a notice, Browse skins, a nav keybind) closes it.
  useEffect(() => {
    leftPage.current = true;
    hide();
  }, [key, hide]);

  return (
    <Dialog onOpenChange={(next) => !next && hide()} open={open}>
      <DialogContent
        className={cn(
          "flex w-[calc(100vw-2rem)] flex-col gap-0 overflow-hidden p-0 motion-reduce:data-[state=closed]:animate-none motion-reduce:data-[state=open]:animate-none",
          // A fixed height keeps the pop-up still while heroes and picks change.
          blocked
            ? "max-h-[88vh] sm:max-w-2xl"
            : "h-[min(88vh,920px)] sm:max-w-6xl",
        )}
        onCloseAutoFocus={(event) => {
          // The new page owns focus, such as the option's switch on Squads.
          if (leftPage.current) {
            event.preventDefault();
            return;
          }
          // Without a DialogTrigger, Radix would leave focus on the body.
          if (!opener?.isConnected) return;
          event.preventDefault();
          opener.focus();
        }}
        onOpenAutoFocus={() => {
          leftPage.current = false;
        }}>
        <DialogHeader className='flex-row items-center gap-4 space-y-0 border-b bg-gradient-to-r from-primary/[0.12] via-background to-background px-6 py-5 pr-12 text-left'>
          <div className='flex size-11 shrink-0 items-center justify-center rounded-lg bg-primary/15 text-primary'>
            <Shirt className='h-5 w-5' />
          </div>
          <div className='min-w-0 space-y-1'>
            <DialogTitle className='font-bold font-primary text-2xl'>
              {t("wardrobe.title")}
            </DialogTitle>
            <DialogDescription>{t("wardrobe.subtitle")}</DialogDescription>
          </div>
        </DialogHeader>
        <div className='min-h-0 flex-1 overflow-y-auto px-6 pt-4 pb-6 [scrollbar-gutter:stable]'>
          {blocked ? <WardrobeBlocked reason={blocked} /> : <WardrobeBoard />}
        </div>
      </DialogContent>
    </Dialog>
  );
};
