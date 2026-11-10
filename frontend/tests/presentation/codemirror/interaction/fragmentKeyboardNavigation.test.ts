// @vitest-environment jsdom
import { EditorState } from "@codemirror/state";
import { Decoration, EditorView, RectangleMarker } from "@codemirror/view";
import { waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  fragmentKeyboardNavigation,
  setKeyboardFragmentRelations,
} from "../../../../src/presentation/codemirror/interaction/fragmentKeyboardNavigation";
import type { TextContent } from "../../../../src/domain/model/representation/content/TextContent";

const text = "a bc\n\n x   y\n  z";
const content = {
  text,
  lineNumberMappings: [],
  fragmentTextMappings: [
    { fragmentId: "outer", ranges: [{ startOffset: 0, endOffset: 3 }] },
    {
      fragmentId: "a",
      ranges: [
        { startOffset: 0, endOffset: 0 },
        { startOffset: 15, endOffset: 15 },
      ],
    },
    { fragmentId: "bc", ranges: [{ startOffset: 2, endOffset: 3 }] },
    { fragmentId: "x", ranges: [{ startOffset: 7, endOffset: 7 }] },
    { fragmentId: "y", ranges: [{ startOffset: 11, endOffset: 11 }] },
  ],
};

let editorView: EditorView | undefined;
afterEach(() => {
  editorView?.destroy();
  document.body.replaceChildren();
  vi.restoreAllMocks();
  Reflect.deleteProperty(Range.prototype, "getClientRects");
  Reflect.deleteProperty(Range.prototype, "getBoundingClientRect");
});

function createEditor(editorContent: TextContent = content) {
  const onFragmentClick = vi.fn();
  const onFragmentHover = vi.fn();
  editorView = new EditorView({
    state: EditorState.create({
      doc: editorContent.text,
      extensions: [
        EditorView.decorations.of(
          Decoration.set([Decoration.mark({ class: "syntax" }).range(2, 3)]),
        ),
        fragmentKeyboardNavigation(editorContent, onFragmentClick, "JACK", onFragmentHover),
      ],
    }),
    parent: document.body,
  });
  const sendKey = (key: string, altKey = false) => {
    editorView!.contentDOM.dispatchEvent(
      new KeyboardEvent("keydown", { key, altKey, bubbles: true, cancelable: true }),
    );
  };
  return { onFragmentClick, onFragmentHover, sendKey };
}

function stubTextGeometry() {
  Object.defineProperty(Range.prototype, "getClientRects", { configurable: true, value: () => [] });
  Object.defineProperty(Range.prototype, "getBoundingClientRect", {
    configurable: true,
    value: () => new DOMRect(),
  });
}

describe("fragment keyboard navigation", () => {
  it("previews and selects a fragment mapped only to a line number", () => {
    const lineContent: TextContent = {
      text: "first\nsecond",
      fragmentTextMappings: [],
      lineNumberMappings: [{ fragmentId: "line-target", lineNumber: 2 }],
    };
    const { sendKey, onFragmentHover, onFragmentClick } = createEditor(lineContent);

    sendKey("ArrowRight");
    sendKey(" ");

    expect(onFragmentHover).toHaveBeenLastCalledWith("line-target");
    expect(onFragmentClick).toHaveBeenLastCalledWith("line-target");
  });

  it("announces the full fragment and its confirmed and preview relationship", () => {
    const { sendKey } = createEditor();
    const direct = new Set(["bc"]);
    const contextual = new Set<string>();
    editorView!.dispatch({
      effects: setKeyboardFragmentRelations.of({
        selectedDirectFragmentIds: direct,
        selectedContextualFragmentIds: contextual,
        previewDirectFragmentIds: new Set(),
        previewContextualFragmentIds: new Set(),
      }),
    });
    sendKey("ArrowRight");
    sendKey("ArrowRight");
    const announcement = editorView!.dom.querySelector(".fragment-navigation-announcement")!;
    expect(announcement.textContent).toContain("bc. Direct transformation");
    editorView!.dispatch({
      effects: setKeyboardFragmentRelations.of({
        selectedDirectFragmentIds: direct,
        selectedContextualFragmentIds: contextual,
        previewDirectFragmentIds: new Set(),
        previewContextualFragmentIds: new Set(["bc"]),
      }),
    });
    expect(announcement.textContent).toContain("Contextual relation preview");
  });
  it("outlines the complete active range in one box and removes it on pointer use", async () => {
    stubTextGeometry();
    const measureRange = vi
      .spyOn(RectangleMarker, "forRange")
      .mockReturnValue([
        new RectangleMarker("fragment-navigation-target", 30, 20, 50, 20),
        new RectangleMarker("fragment-navigation-target", 10, 40, 80, 20),
      ]);
    const { onFragmentHover, sendKey } = createEditor();
    sendKey("ArrowRight");
    sendKey("ArrowRight");
    await waitFor(() => {
      expect(measureRange).toHaveBeenLastCalledWith(
        editorView,
        "fragment-navigation-target",
        expect.objectContaining({ from: 2, to: 4 }),
      );
      const target = editorView!.dom.querySelector<HTMLElement>(".fragment-navigation-target");
      expect(target?.style.left).toBe("10px");
      expect(target?.style.top).toBe("20px");
      expect(target?.style.width).toBe("80px");
      expect(target?.style.height).toBe("40px");
      expect(editorView!.dom.querySelectorAll(".fragment-navigation-target")).toHaveLength(1);
    });
    editorView!.contentDOM.dispatchEvent(new MouseEvent("mousemove", { bubbles: true }));
    await waitFor(() =>
      expect(editorView!.dom.querySelector(".fragment-navigation-target")).toBeNull(),
    );
    expect(onFragmentHover).toHaveBeenLastCalledWith(null);
  });

  it("measures multiline fragments by their text, without extending lines to the viewport edge", async () => {
    stubTextGeometry();
    const measureRange = vi
      .spyOn(RectangleMarker, "forRange")
      .mockReturnValue([new RectangleMarker("fragment-navigation-target", 10, 20, 50, 20)]);
    const { sendKey } = createEditor({
      text: "abc\ndefg\nz",
      lineNumberMappings: [],
      fragmentTextMappings: [
        { fragmentId: "multiline", ranges: [{ startOffset: 0, endOffset: 9 }] },
      ],
    });
    sendKey("ArrowRight");
    await waitFor(() => {
      expect(measureRange.mock.calls.map(([, , range]) => [range.from, range.to])).toEqual(
        expect.arrayContaining([
          [0, 3],
          [4, 8],
          [9, 10],
        ]),
      );
    });
  });

  it("previews the same fragment that Space selects and clears preview on blur", () => {
    const { onFragmentClick, onFragmentHover, sendKey } = createEditor();
    editorView!.focus();
    sendKey("ArrowRight");
    expect(onFragmentHover).toHaveBeenLastCalledWith("a");
    sendKey("ArrowRight");
    expect(onFragmentHover).toHaveBeenLastCalledWith("bc");
    sendKey(" ");
    expect(onFragmentClick).toHaveBeenLastCalledWith("bc");
    editorView!.contentDOM.blur();
    expect(onFragmentHover).toHaveBeenLastCalledWith(null);
    editorView!.focus();
    expect(onFragmentHover).toHaveBeenLastCalledWith("bc");
  });
  it("clears the keyboard target after switching to the pointer", () => {
    const { onFragmentClick, sendKey } = createEditor();
    sendKey("ArrowRight");
    editorView!.contentDOM.dispatchEvent(new MouseEvent("mousemove", { bubbles: true }));
    sendKey(" ");
    expect(onFragmentClick).not.toHaveBeenCalled();
    sendKey("ArrowRight");
    sendKey(" ");
    expect(onFragmentClick).toHaveBeenCalledExactlyOnceWith("a");
  });
  it("selects the most specific fragment at each start across lines and repeated ranges", () => {
    const { onFragmentClick, sendKey } = createEditor();
    sendKey("ArrowRight");
    sendKey(" ");
    sendKey("ArrowRight");
    sendKey(" ");
    sendKey("ArrowRight");
    sendKey(" ");
    sendKey("ArrowRight");
    sendKey("ArrowRight");
    sendKey(" ");
    expect(onFragmentClick.mock.calls).toEqual([["a"], ["bc"], ["x"], ["a"]]);
  });

  it("skips empty lines and chooses the closest start on the next mapped line", () => {
    const { onFragmentClick, sendKey } = createEditor();
    sendKey("ArrowRight");
    sendKey("ArrowRight");
    sendKey("ArrowDown");
    sendKey(" ");
    sendKey("ArrowDown");
    sendKey(" ");
    sendKey("ArrowUp");
    sendKey(" ");
    expect(onFragmentClick.mock.calls).toEqual([["x"], ["a"], ["x"]]);
  });

  it("keeps selection unchanged while horizontally scrolling", () => {
    const { onFragmentClick, sendKey } = createEditor();
    sendKey("ArrowRight");
    sendKey("PageDown", true);
    expect(editorView!.scrollDOM.scrollLeft).toBeGreaterThan(0);
    editorView!.contentDOM.dispatchEvent(
      new KeyboardEvent("keyup", { key: "PageDown", bubbles: true }),
    );
    expect(onFragmentClick).not.toHaveBeenCalled();
    sendKey(" ");
    expect(onFragmentClick).toHaveBeenCalledExactlyOnceWith("a");
  });
});
