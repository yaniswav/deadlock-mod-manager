import { DotsSixVerticalIcon } from "@phosphor-icons/react";
import type { DragEvent, MouseEvent } from "react";
import { useTranslation } from "react-i18next";

type StreamObsDragHandleProps = {
  /** The link OBS turns into a Browser Source when it is dropped on its preview. */
  url: string;
  widgetName: string;
};

const startDrag = (url: string) => (event: DragEvent<HTMLAnchorElement>) => {
  event.dataTransfer.effectAllowed = "copy";
  event.dataTransfer.setData("text/uri-list", url);
  event.dataTransfer.setData("text/plain", url);
};

const stayOnPage = (event: MouseEvent<HTMLAnchorElement>) =>
  event.preventDefault();

// index.css turns link dragging off app-wide (`:where(a)`, no specificity);
// this one has to leave the window for OBS.
export const StreamObsDragHandle = ({
  url,
  widgetName,
}: StreamObsDragHandleProps) => {
  const { t } = useTranslation();
  return (
    <a
      aria-label={t("streamOverlay.editor.dragToObsFor", {
        widget: widgetName,
      })}
      className='inline-flex cursor-grab [-webkit-user-drag:element] items-center gap-1 rounded-md border border-dashed px-2 py-1 text-muted-foreground text-xs hover:text-foreground active:cursor-grabbing'
      draggable
      href={url}
      onClick={stayOnPage}
      onDragStart={startDrag(url)}
      // Mouse only: the copy button next to it is the keyboard's way.
      tabIndex={-1}
      title={t("streamOverlay.editor.dragToObsHint")}>
      <DotsSixVerticalIcon />
      {t("streamOverlay.editor.dragToObs")}
    </a>
  );
};
