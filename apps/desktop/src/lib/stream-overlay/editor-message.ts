import {
  type EditorMessage,
  editorMessageSchema,
} from "./editor-message-schema";

type FrameEvent = Pick<MessageEvent, "data" | "origin" | "source">;

type EditorFrame = {
  origin: string;
  window: MessageEventSource | null;
};

/** The message, if the editor frame DMM embedded sent a valid one; null for anything else. */
export const editorMessageFrom = (
  event: FrameEvent,
  frame: EditorFrame,
): EditorMessage | null => {
  if (
    frame.window === null ||
    event.source !== frame.window ||
    event.origin !== frame.origin
  ) {
    return null;
  }
  const parsed = editorMessageSchema.safeParse(event.data);
  return parsed.success ? parsed.data : null;
};
