// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { installKeyboardViewportScrolling } from "../../../src/presentation/interaction/keyboardViewportScrolling";

afterEach(() => {
  document.body.replaceChildren();
  vi.unstubAllGlobals();
});

function createScrollableViewport() {
  const panels = document.createElement("div");
  const viewport = document.createElement("div");
  viewport.className = "representation-tree-viewport";
  viewport.tabIndex = 0;
  panels.append(viewport);
  document.body.append(panels);
  viewport.focus();
  const frames = new Map<number, FrameRequestCallback>();
  let frameId = 0;
  vi.stubGlobal("requestAnimationFrame", (callback: FrameRequestCallback) => {
    frames.set(++frameId, callback);
    return frameId;
  });
  vi.stubGlobal("cancelAnimationFrame", (cancelledFrameId: number) =>
    frames.delete(cancelledFrameId),
  );
  const removeKeyboardScrolling = installKeyboardViewportScrolling(viewport, viewport);

  function advanceFrame(time: number): void {
    const scheduledFrames = [...frames.values()];
    frames.clear();
    scheduledFrames.forEach((frame) => frame(time));
  }

  return { panels, viewport, frames, advanceFrame, removeKeyboardScrolling };
}

describe("keyboard viewport scrolling", () => {
  it("scrolls continuously while Page Down is held and stops on release", () => {
    const { viewport, frames, advanceFrame, removeKeyboardScrolling } = createScrollableViewport();
    viewport.dispatchEvent(
      new KeyboardEvent("keydown", { key: "PageDown", bubbles: true, cancelable: true }),
    );
    const initialPosition = viewport.scrollTop;
    advanceFrame(100);
    advanceFrame(116);
    expect(viewport.scrollTop).toBeGreaterThan(initialPosition);
    viewport.dispatchEvent(new KeyboardEvent("keyup", { key: "PageDown", bubbles: true }));
    expect(frames.size).toBe(0);
    const releasedPosition = viewport.scrollTop;
    advanceFrame(132);
    expect(viewport.scrollTop).toBe(releasedPosition);
    removeKeyboardScrolling();
  });

  it("scrolls horizontally with Alt and Page Down until Alt is released", () => {
    const { panels, viewport, frames, advanceFrame, removeKeyboardScrolling } =
      createScrollableViewport();
    viewport.dispatchEvent(
      new KeyboardEvent("keydown", {
        key: "PageDown",
        altKey: true,
        bubbles: true,
        cancelable: true,
      }),
    );
    const initialPosition = viewport.scrollLeft;
    advanceFrame(100);
    advanceFrame(116);
    expect(viewport.scrollLeft).toBeGreaterThan(initialPosition);
    expect(panels.scrollLeft).toBe(0);
    expect(viewport.scrollTop).toBe(0);
    viewport.dispatchEvent(new KeyboardEvent("keyup", { key: "Alt", bubbles: true }));
    expect(frames.size).toBe(0);
    removeKeyboardScrolling();
  });

  it("scrolls left with Alt and Page Up and stops when Page Up is released", () => {
    const { panels, viewport, frames, removeKeyboardScrolling } = createScrollableViewport();
    viewport.scrollLeft = 100;
    viewport.dispatchEvent(
      new KeyboardEvent("keydown", {
        key: "PageUp",
        altKey: true,
        bubbles: true,
        cancelable: true,
      }),
    );
    expect(viewport.scrollLeft).toBeLessThan(100);
    expect(panels.scrollLeft).toBe(0);
    expect(viewport.scrollTop).toBe(0);
    viewport.dispatchEvent(new KeyboardEvent("keyup", { key: "PageUp", bubbles: true }));
    expect(frames.size).toBe(0);
    removeKeyboardScrolling();
  });

  it("scrolls the CodeMirror viewport when its content is focused", () => {
    const { panels, viewport, frames, removeKeyboardScrolling } = createScrollableViewport();
    viewport.className = "cm-scroller";
    const editorContent = document.createElement("div");
    editorContent.className = "cm-content";
    editorContent.tabIndex = 0;
    viewport.append(editorContent);
    editorContent.focus();
    editorContent.dispatchEvent(
      new KeyboardEvent("keydown", {
        key: "PageDown",
        altKey: true,
        bubbles: true,
        cancelable: true,
      }),
    );
    expect(viewport.scrollLeft).toBeGreaterThan(0);
    expect(panels.scrollLeft).toBe(0);
    editorContent.dispatchEvent(new KeyboardEvent("keyup", { key: "PageDown", bubbles: true }));
    expect(frames.size).toBe(0);
    removeKeyboardScrolling();
  });

  it("stops scrolling when the viewport loses focus", () => {
    const { viewport, frames, removeKeyboardScrolling } = createScrollableViewport();
    viewport.dispatchEvent(
      new KeyboardEvent("keydown", { key: "PageUp", bubbles: true, cancelable: true }),
    );
    viewport.blur();
    expect(frames.size).toBe(0);
    removeKeyboardScrolling();
  });
});
