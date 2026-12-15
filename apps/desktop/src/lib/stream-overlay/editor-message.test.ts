import { describe, expect, it } from "bun:test";
import { editorMessageFrom } from "./editor-message";
import type { EditorMessage } from "./editor-message-schema";

const ORIGIN = "http://127.0.0.1:43130";
const { port1: frameWindow, port2: otherWindow } = new MessageChannel();
const frame = { origin: ORIGIN, window: frameWindow };

const place = {
  type: "dmm-overlay-place",
  layout: "vertical",
  widget: "vote",
  placement: { x: 12.5, y: 40, scale: 1.25 },
} satisfies EditorMessage;

const fromFrame = <Data>(data: Data) => ({
  data,
  origin: ORIGIN,
  source: frameWindow,
});

describe("editorMessageFrom", () => {
  it("accepts a placement or a selection from the embedded frame", () => {
    expect(editorMessageFrom(fromFrame(place), frame)).toEqual(place);
    expect(
      editorMessageFrom(
        fromFrame({ type: "dmm-overlay-select", widget: "skinPopup" }),
        frame,
      ),
    ).toEqual({ type: "dmm-overlay-select", widget: "skinPopup" });
    expect(
      editorMessageFrom(
        fromFrame({ type: "dmm-overlay-select", widget: null }),
        frame,
      ),
    ).toEqual({ type: "dmm-overlay-select", widget: null });
  });

  it("ignores another origin, another window, or a frame not loaded yet", () => {
    const event = fromFrame(place);
    expect(
      editorMessageFrom({ ...event, origin: "http://127.0.0.1:43131" }, frame),
    ).toBeNull();
    expect(
      editorMessageFrom({ ...event, origin: "http://localhost:43130" }, frame),
    ).toBeNull();
    expect(
      editorMessageFrom({ ...event, source: otherWindow }, frame),
    ).toBeNull();
    expect(editorMessageFrom({ ...event, source: null }, frame)).toBeNull();
    expect(
      editorMessageFrom({ ...event, source: null }, { ...frame, window: null }),
    ).toBeNull();
  });

  it("ignores payloads of the wrong shape", () => {
    for (const data of [
      { ...place, type: "dmm-overlay-config" },
      { ...place, widget: "chatSkin" },
      { ...place, layout: "square" },
      { ...place, placement: { x: "1", y: 2, scale: 1 } },
      { ...place, placement: { x: 1, y: 2 } },
      { ...place, placement: { x: Number.NaN, y: 2, scale: 1 } },
      { type: "dmm-overlay-select" },
      { type: "dmm-overlay-select", widget: "scenes" },
    ]) {
      expect(editorMessageFrom(fromFrame(data), frame)).toBeNull();
    }
    for (const data of ["dmm-overlay-place", null, 4, [place]]) {
      expect(
        editorMessageFrom({ data, origin: ORIGIN, source: frameWindow }, frame),
      ).toBeNull();
    }
  });
});
