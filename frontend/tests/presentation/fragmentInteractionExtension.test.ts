import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { EditorView } from "@codemirror/view";
import { fragmentInteractionExtension } from "../../src/presentation/codemirror/interaction/fragmentInteractionExtension";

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
  fragmentMappings: [
    { fragmentId: "expression", ranges: [{ startOffset: 0, endOffset: 2 }] },
    { fragmentId: "left", ranges: [{ startOffset: 0, endOffset: 0 }] },
    { fragmentId: "right", ranges: [{ startOffset: 2, endOffset: 2 }] },
  ],
};

let frames: Map<number, FrameRequestCallback>;

function flushFrame(): void {
  const callbacks = [...frames.values()];
  frames.clear();
  callbacks.forEach((callback) => callback(0));
}

function setup() {
  const onClick = vi.fn();
  const onHover = vi.fn();
  const view = {
    state: { doc: { length: content.text.length } },
    posAndSideAtCoords: vi.fn(({ x }: { x: number }) => ({
      pos: Math.floor(x / 10),
      assoc: 1,
    })),
    coordsForChar: vi.fn((offset: number) => ({
      left: offset * 10,
      right: (offset + 1) * 10,
      top: 0,
      bottom: 10,
    })),
  };
  const definition = fragmentInteractionExtension(
    content,
    onClick,
    onHover,
  ) as unknown as PluginDefinition;
  const plugin = definition.create(view as unknown as EditorView);
  const dispatch = (type: string, x = 5, y = 5) => {
    const event = { clientX: x, clientY: y, stopPropagation: vi.fn() };
    const handled = definition.spec.eventHandlers[type].call(
      plugin,
      event as unknown as MouseEvent,
    );
    return { event, handled };
  };
  return { onClick, onHover, view, plugin, dispatch };
}

beforeEach(() => {
  frames = new Map();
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
    vi.fn((id: number) => frames.delete(id)),
  );
});

afterEach(() => vi.unstubAllGlobals());

describe("fragmentInteractionExtension", () => {
  it("coalesces movement into one lookup at the latest position and only reports changed fragments", () => {
    const { dispatch, view, onHover } = setup();
    dispatch("mousemove", 5);
    dispatch("mousemove", 25);
    expect(frames.size).toBe(1);
    expect(view.posAndSideAtCoords).not.toHaveBeenCalled();
    flushFrame();
    expect(view.posAndSideAtCoords).toHaveBeenCalledTimes(1);
    expect(onHover).toHaveBeenCalledExactlyOnceWith("right");
    dispatch("mousemove", 26);
    flushFrame();
    expect(onHover).toHaveBeenCalledTimes(1);
  });

  it.each(["mouseleave", "scroll"])("clears hover and cancels pending movement on %s", (type) => {
    const { dispatch, onHover } = setup();
    dispatch("mousemove");
    flushFrame();
    expect(onHover).toHaveBeenLastCalledWith("left");
    dispatch("mousemove", 25);
    dispatch(type);
    flushFrame();
    expect(onHover.mock.calls).toEqual([["left"], [null]]);
    expect(frames.size).toBe(0);
  });

  it("clears hover over unmapped characters and outside character bounds", () => {
    const { dispatch, onHover } = setup();
    dispatch("mousemove");
    flushFrame();
    dispatch("mousemove", 35);
    flushFrame();
    expect(onHover).toHaveBeenLastCalledWith(null);
    dispatch("mousemove");
    flushFrame();
    dispatch("mousemove", 5, 20);
    flushFrame();
    expect(onHover.mock.calls).toEqual([["left"], [null], ["left"], [null]]);
  });

  it("resolves clicks synchronously and discards stale pending hover positions", () => {
    const { dispatch, onClick, onHover } = setup();
    dispatch("mousemove", 5);
    const { event, handled } = dispatch("click", 25);
    expect(handled).toBe(false);
    expect(event.stopPropagation).toHaveBeenCalledOnce();
    expect(onClick).toHaveBeenCalledExactlyOnceWith("right");
    expect(onHover).toHaveBeenCalledExactlyOnceWith("right");
    flushFrame();
    expect(onHover).toHaveBeenCalledTimes(1);
  });

  it("lets clicks outside mapped fragments reach the deselection handler", () => {
    const { dispatch, onClick } = setup();
    const { event } = dispatch("click", 35);
    expect(event.stopPropagation).not.toHaveBeenCalled();
    expect(onClick).not.toHaveBeenCalled();
  });

  it("uses the same character-side correction for hover and click", () => {
    const { dispatch, view, onHover, onClick } = setup();
    view.posAndSideAtCoords.mockReturnValue({ pos: 1, assoc: -1 });
    dispatch("mousemove");
    flushFrame();
    dispatch("click");
    expect(onHover).toHaveBeenCalledExactlyOnceWith("left");
    expect(onClick).toHaveBeenCalledExactlyOnceWith("left");
  });

  it("cancels pending frames and clears hover when the plugin is destroyed", () => {
    const { dispatch, plugin, onHover } = setup();
    dispatch("mousemove");
    flushFrame();
    dispatch("mousemove", 25);
    plugin.destroy();
    flushFrame();
    expect(onHover.mock.calls).toEqual([["left"], [null]]);
    expect(frames.size).toBe(0);
  });
});
