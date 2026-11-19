// @vitest-environment jsdom
import { FragmentRangeIndex } from "../../../../src/presentation/codemirror/content/FragmentRangeIndex";
import { EditorState } from "@codemirror/state";
import { Decoration, EditorView, RectangleMarker } from "@codemirror/view";
import { waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  fragmentKeyboardNavigation,
  setKeyboardFragmentRelations,
} from "../../../../src/presentation/codemirror/interaction/fragmentKeyboardNavigation";
import type { TextContent } from "../../../../src/domain/model/representation/content/TextContent";
import type { GraphIndices } from "../../../../src/domain/services/GraphIndices";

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

function createEditor(
  editorContent: TextContent = content,
  childrenByFragmentId: GraphIndices["childrenByFragmentId"] = new Map(),
) {
  const onFragmentClick = vi.fn();
  const onFragmentKeyboardPreview = vi.fn();
  editorView = new EditorView({
    state: EditorState.create({
      doc: editorContent.text,
      extensions: [
        EditorView.decorations.of(
          Decoration.set([Decoration.mark({ class: "syntax" }).range(2, 3)]),
        ),
        fragmentKeyboardNavigation(
          new FragmentRangeIndex(editorContent),
          onFragmentClick,
          editorContent.syntax ?? "JACK",
          onFragmentKeyboardPreview,
          childrenByFragmentId,
        ),
      ],
    }),
    parent: document.body,
  });
  const sendKey = (key: string, altKey = false) => {
    editorView!.contentDOM.dispatchEvent(
      new KeyboardEvent("keydown", { key, altKey, bubbles: true, cancelable: true }),
    );
  };
  return { onFragmentClick, onFragmentKeyboardPreview, sendKey };
}

function stubTextGeometry() {
  Object.defineProperty(Range.prototype, "getClientRects", { configurable: true, value: () => [] });
  Object.defineProperty(Range.prototype, "getBoundingClientRect", {
    configurable: true,
    value: () => new DOMRect(),
  });
}

function markFragments(directFragmentIds: string[], contextualFragmentIds: string[]) {
  editorView!.dispatch({
    effects: setKeyboardFragmentRelations.of({
      selectedDirectFragmentIds: new Set(directFragmentIds),
      selectedContextualFragmentIds: new Set(contextualFragmentIds),
      previewDirectFragmentIds: new Set(),
      previewContextualFragmentIds: new Set(),
    }),
  });
}

describe("fragment keyboard navigation", () => {
  it("enters a marked Hack block at its first label and previews that label", () => {
    const { sendKey, onFragmentClick, onFragmentKeyboardPreview } = createEditor(
      {
        syntax: "hack",
        text: "0;JMP\n(Ball.new)\n@0\nD=A",
        lineNumberMappings: [],
        fragmentTextMappings: [
          { fragmentId: "jump", ranges: [{ startOffset: 0, endOffset: 4 }] },
          { fragmentId: "function-block", ranges: [{ startOffset: 6, endOffset: 22 }] },
          { fragmentId: "label", ranges: [{ startOffset: 6, endOffset: 15 }] },
          { fragmentId: "address", ranges: [{ startOffset: 17, endOffset: 18 }] },
        ],
      },
      new Map([["function-block", ["address", "label"]]]),
    );
    markFragments([], ["function-block"]);

    editorView!.focus();
    expect(onFragmentKeyboardPreview).toHaveBeenCalledExactlyOnceWith("label");
    expect(onFragmentClick).not.toHaveBeenCalled();
    expect(editorView!.dom.querySelector(".fragment-navigation-announcement")?.textContent).toBe(
      "hack, line 2, column 1: (Ball.new)",
    );
    sendKey(" ");
    expect(onFragmentClick).toHaveBeenCalledExactlyOnceWith("label");
    sendKey("ArrowDown");
    expect(onFragmentKeyboardPreview).toHaveBeenLastCalledWith("address");
  });

  it("previews the first child in text order even when its operand starts at the same offset", () => {
    const { onFragmentKeyboardPreview } = createEditor(
      {
        syntax: "ir",
        text: "X=Y\nRET",
        lineNumberMappings: [],
        fragmentTextMappings: [
          { fragmentId: "destination", ranges: [{ startOffset: 0, endOffset: 0 }] },
          { fragmentId: "block", ranges: [{ startOffset: 0, endOffset: 6 }] },
          { fragmentId: "compute", ranges: [{ startOffset: 0, endOffset: 2 }] },
          { fragmentId: "source", ranges: [{ startOffset: 2, endOffset: 2 }] },
          { fragmentId: "return", ranges: [{ startOffset: 4, endOffset: 6 }] },
        ],
      },
      new Map([
        ["block", ["return", "compute"]],
        ["compute", ["destination", "source"]],
      ]),
    );
    markFragments(["block"], []);

    editorView!.focus();
    expect(onFragmentKeyboardPreview).toHaveBeenCalledExactlyOnceWith("compute");

    editorView!.contentDOM.blur();
    markFragments(["destination"], ["block"]);
    editorView!.focus();
    expect(onFragmentKeyboardPreview).toHaveBeenLastCalledWith("destination");
  });

  it("focuses and previews the marked range sharing a start with a smaller fragment", () => {
    const { sendKey, onFragmentKeyboardPreview, onFragmentClick } = createEditor();
    markFragments(["x", "outer"], ["a"]);

    editorView!.focus();

    const announcement = editorView!.dom.querySelector(".fragment-navigation-announcement")!;
    expect(announcement.textContent).toContain("column 1: a bc. Direct transformation");
    expect(onFragmentClick).not.toHaveBeenCalled();
    expect(onFragmentKeyboardPreview).toHaveBeenCalledExactlyOnceWith("outer");
    sendKey(" ");
    expect(onFragmentClick).toHaveBeenCalledExactlyOnceWith("outer");
    sendKey("ArrowRight");
    expect(onFragmentKeyboardPreview).toHaveBeenLastCalledWith("bc");
  });

  it("retains the focused occurrence and follows a changed selection on re-entry", () => {
    const { sendKey, onFragmentClick } = createEditor();
    markFragments(["other-view"], ["y"]);
    editorView!.focus();
    const announcement = editorView!.dom.querySelector(".fragment-navigation-announcement")!;
    expect(announcement.textContent).toContain("line 3, column 6: y. Contextual relation");

    sendKey("ArrowRight");
    editorView!.contentDOM.blur();
    markFragments(["a", "bc"], ["y"]);
    editorView!.focus();
    expect(announcement.textContent).toContain("line 4, column 3: z. Direct transformation");

    editorView!.contentDOM.blur();
    markFragments(["x"], ["a"]);
    editorView!.focus();
    expect(announcement.textContent).toContain("line 3, column 2: x. Direct transformation");
    expect(onFragmentClick).not.toHaveBeenCalled();
  });

  it("previews and selects a fragment mapped only to a line number", () => {
    const lineContent: TextContent = {
      text: "first\nsecond",
      fragmentTextMappings: [],
      lineNumberMappings: [{ fragmentId: "line-target", lineNumber: 2 }],
    };
    const { sendKey, onFragmentKeyboardPreview, onFragmentClick } = createEditor(lineContent);

    sendKey("ArrowRight");
    sendKey(" ");

    expect(onFragmentKeyboardPreview).toHaveBeenLastCalledWith("line-target");
    expect(onFragmentClick).toHaveBeenLastCalledWith("line-target");
  });

  it("announces the full fragment and its confirmed and preview relationship", () => {
    const { sendKey } = createEditor();
    editorView!.focus();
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
    const { onFragmentKeyboardPreview, sendKey } = createEditor();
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
    expect(onFragmentKeyboardPreview).toHaveBeenLastCalledWith(null);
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
    const { onFragmentClick, onFragmentKeyboardPreview, sendKey } = createEditor();
    editorView!.focus();
    sendKey("ArrowRight");
    expect(onFragmentKeyboardPreview).toHaveBeenLastCalledWith("a");
    sendKey("ArrowRight");
    expect(onFragmentKeyboardPreview).toHaveBeenLastCalledWith("bc");
    sendKey(" ");
    expect(onFragmentClick).toHaveBeenLastCalledWith("bc");
    editorView!.contentDOM.blur();
    expect(onFragmentKeyboardPreview).toHaveBeenLastCalledWith(null);
    editorView!.focus();
    expect(onFragmentKeyboardPreview).toHaveBeenLastCalledWith("bc");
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
