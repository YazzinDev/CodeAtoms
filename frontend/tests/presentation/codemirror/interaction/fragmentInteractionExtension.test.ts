import { FragmentRangeIndex } from "../../../../src/presentation/codemirror/content/FragmentRangeIndex";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { EditorView } from "@codemirror/view";
import { fragmentInteractionExtension } from "../../../../src/presentation/codemirror/interaction/fragmentInteractionExtension";

// Exercise the registered handlers and lifecycle without a browser DOM.
vi.mock("@codemirror/view", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@codemirror/view")>();
  return {
    ...actual,
    ViewPlugin: {
      define: (create: unknown, spec: unknown) => ({ create, spec }),
    },
  };
});

interface Interaction {
  destroy(): void;
}

interface PluginDefinition {
  create(view: EditorView): Interaction;
  spec: {
    eventHandlers: Record<string, (this: Interaction, event: MouseEvent) => boolean>;
  };
}

const content = {
  text: "a+b ",
  lineNumberMappings: [],
  fragmentTextMappings: [
    { fragmentId: "expression", ranges: [{ startOffset: 0, endOffset: 2 }] },
    { fragmentId: "left", ranges: [{ startOffset: 0, endOffset: 0 }] },
    { fragmentId: "right", ranges: [{ startOffset: 2, endOffset: 2 }] },
  ],
};

const activePlugins = new Set<Interaction>();

function createInteraction() {
  const frames = new Map<number, FrameRequestCallback>();
  let nextFrame = 0;
  vi.stubGlobal(
    "requestAnimationFrame",
    vi.fn((callback: FrameRequestCallback) => {
      frames.set(++nextFrame, callback);
      return nextFrame;
    }),
  );
  vi.stubGlobal(
    "cancelAnimationFrame",
    vi.fn((frameId: number) => frames.delete(frameId)),
  );
  const flushFrame = () => {
    const callbacks = [...frames.values()];
    frames.clear();
    callbacks.forEach((callback) => callback(0));
  };
  const onClick = vi.fn();
  const onHover = vi.fn();
  const characterWidth = 10;
  const characterHeight = 10;
  const view = {
    state: { doc: { length: content.text.length } },
    posAndSideAtCoords: vi.fn(({ x }: { x: number }) => ({
      pos: Math.floor(x / characterWidth),
      assoc: 1,
    })),
    coordsForChar: vi.fn((offset: number) => ({
      left: offset * characterWidth,
      right: (offset + 1) * characterWidth,
      top: 0,
      bottom: characterHeight,
    })),
  };
  const definition = fragmentInteractionExtension(
    new FragmentRangeIndex(content),
    onClick,
    onHover,
  ) as unknown as PluginDefinition;
  const plugin = definition.create(view as unknown as EditorView);
  activePlugins.add(plugin);
  const dispatch = (type: string, x = 5, y = 5) => {
    const event = { clientX: x, clientY: y, stopPropagation: vi.fn() };
    const handled = definition.spec.eventHandlers[type].call(
      plugin,
      event as unknown as MouseEvent,
    );
    return { event, handled };
  };
  const destroy = () => {
    activePlugins.delete(plugin);
    plugin.destroy();
  };
  return { onClick, onHover, view, dispatch, frames, flushFrame, destroy };
}

afterEach(() => {
  for (const plugin of activePlugins) {
    plugin.destroy();
  }
  activePlugins.clear();
  vi.unstubAllGlobals();
});

describe("fragmentInteractionExtension", () => {
  it("waits for the next animation frame before looking up the hovered fragment", () => {
    // Arrange
    const { dispatch, view, frames } = createInteraction();

    // Act
    dispatch("mousemove", 5);
    dispatch("mousemove", 25);

    // Assert
    expect(frames.size).toBe(1);
    expect(view.posAndSideAtCoords).not.toHaveBeenCalled();
  });

  it("looks up the hovered fragment once at the last mouse position in the frame", () => {
    // Arrange
    const { dispatch, view, onHover, flushFrame } = createInteraction();
    dispatch("mousemove", 5);
    dispatch("mousemove", 25);

    // Act
    flushFrame();

    // Assert
    expect(view.posAndSideAtCoords).toHaveBeenCalledTimes(1);
    expect(onHover).toHaveBeenCalledExactlyOnceWith("right");
  });

  it("reports hover only when the fragment changes", () => {
    // Arrange
    const { dispatch, onHover, flushFrame } = createInteraction();
    dispatch("mousemove", 25);
    flushFrame();
    onHover.mockClear();

    // Act
    dispatch("mousemove", 26);
    flushFrame();

    // Assert
    expect(onHover).not.toHaveBeenCalled();
  });

  it.each(["mouseleave", "scroll"])("clears hover and cancels pending movement on %s", (type) => {
    // Arrange
    const { dispatch, onHover, frames, flushFrame } = createInteraction();
    dispatch("mousemove");
    flushFrame();
    dispatch("mousemove", 25);

    // Act
    dispatch(type);
    flushFrame();

    // Assert
    expect(onHover.mock.calls).toEqual([["left"], [null]]);
    expect(frames.size).toBe(0);
  });

  it.each([
    { scenario: "an unmapped character", x: 35, y: 5 },
    { scenario: "a position outside character bounds", x: 5, y: 20 },
  ])("clears hover over $scenario", ({ x, y }) => {
    // Arrange
    const { dispatch, onHover, flushFrame } = createInteraction();
    dispatch("mousemove");
    flushFrame();

    // Act
    dispatch("mousemove", x, y);
    flushFrame();

    // Assert
    expect(onHover.mock.calls).toEqual([["left"], [null]]);
  });

  it("resolves clicks synchronously and discards pending hover positions", () => {
    // Arrange
    const { dispatch, onClick, onHover, flushFrame } = createInteraction();
    dispatch("mousemove", 5);

    // Act
    const { event, handled } = dispatch("click", 25);
    flushFrame();

    // Assert
    expect(handled).toBe(false);
    expect(event.stopPropagation).toHaveBeenCalledOnce();
    expect(onClick).toHaveBeenCalledExactlyOnceWith("right");
    expect(onHover).toHaveBeenCalledExactlyOnceWith("right");
  });

  it("lets clicks outside mapped fragments reach deselection", () => {
    // Arrange
    const { dispatch, onClick } = createInteraction();

    // Act
    const { event } = dispatch("click", 35);

    // Assert
    expect(event.stopPropagation).not.toHaveBeenCalled();
    expect(onClick).not.toHaveBeenCalled();
  });

  it.each(["mousemove", "click"])("corrects the character side for %s", (type) => {
    // Arrange
    const { dispatch, view, onHover, onClick, flushFrame } = createInteraction();
    const reportFragment = type === "click" ? onClick : onHover;
    view.posAndSideAtCoords.mockReturnValue({ pos: 1, assoc: -1 });

    // Act
    dispatch(type);
    flushFrame();

    // Assert
    expect(reportFragment).toHaveBeenCalledExactlyOnceWith("left");
  });

  it("cancels pending frames and clears hover when destroyed", () => {
    // Arrange
    const { dispatch, destroy, onHover, frames, flushFrame } = createInteraction();
    dispatch("mousemove");
    flushFrame();
    dispatch("mousemove", 25);

    // Act
    destroy();
    flushFrame();

    // Assert
    expect(onHover.mock.calls).toEqual([["left"], [null]]);
    expect(frames.size).toBe(0);
  });
});
