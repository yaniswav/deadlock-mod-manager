import { z } from "zod";
import { OVERLAY_LAYOUTS, OVERLAY_WIDGET_IDS } from "./constants";

const widgetId = z.enum(OVERLAY_WIDGET_IDS);

/** What the editor frame may post: a selection, or a widget's new place. */
export const editorMessageSchema = z.discriminatedUnion("type", [
  // Null clears the selection.
  z.object({
    type: z.literal("dmm-overlay-select"),
    widget: widgetId.nullable(),
  }),
  z.object({
    type: z.literal("dmm-overlay-place"),
    layout: z.enum(OVERLAY_LAYOUTS),
    widget: widgetId,
    placement: z.object({ x: z.number(), y: z.number(), scale: z.number() }),
  }),
]);

export type EditorMessage = z.infer<typeof editorMessageSchema>;
