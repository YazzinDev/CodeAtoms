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
import { buildFragmentLabels } from "../../../../src/presentation/model/buildFragmentLabels";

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
  const typeByFragmentId = new Map([
    ["outer", "IF_STATEMENT"],
    ["return", "RETURN_STATEMENT"],
    ["label", "LABEL"],
    ["compute", "C_INSTRUCTION"],
    ["destination", "HACK_DEST"],
    ["source", "HACK_COMP"],
    ["address", "A_INSTRUCTION"],
  ]);
  const parentByFragmentId = new Map(
    [...childrenByFragmentId].flatMap(([parentId, childIds]) =>
      childIds.map((childId) => [childId, parentId] as const),
    ),
  );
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
          buildFragmentLabels([
            {
              id: "representation",
              sources: [],
              displayName: "Test",
              content: editorContent,
              fragments: editorContent.fragmentTextMappings.map(({ fragmentId }) => ({
                id: fragmentId,
                type: typeByFragmentId.get(fragmentId) ?? "VARIABLE_REFERENCE",
              })),
            },
          ]),
          onFragmentKeyboardPreview,
          childrenByFragmentId,
          parentByFragmentId,
        ),
      ],
    }),
    parent: document.body,
  });
  const sendKey = (key: string, altKey = false) => {
    editorView!.dom.dispatchEvent(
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
      directFragmentIds: new Set(directFragmentIds),
      contextualFragmentIds: new Set(contextualFragmentIds),
    }),
  });
}

describe("fragment keyboard navigation", () => {
  it("enters D=A before D and A and inherits the enclosing block's direct match", () => {
    const { sendKey, onFragmentClick, onFragmentKeyboardPreview } = createEditor(
      {
        text: "@0\nD=A\n@SP",
        fragmentTextMappings: [
          { fragmentId: "block", ranges: [{ startOffset: 0, endOffset: 9 }] },
          { fragmentId: "address", ranges: [{ startOffset: 0, endOffset: 1 }] },
          { fragmentId: "destination", ranges: [{ startOffset: 3, endOffset: 3 }] },
          { fragmentId: "compute", ranges: [{ startOffset: 3, endOffset: 5 }] },
          { fragmentId: "source", ranges: [{ startOffset: 5, endOffset: 5 }] },
          { fragmentId: "next-address", ranges: [{ startOffset: 7, endOffset: 9 }] },
        ],
        lineNumberMappings: [],
      },
      new Map([
        ["block", ["address", "compute", "next-address"]],
        ["compute", ["destination", "source"]],
      ]),
    );
    markFragments(["block"], []);
    editorView!.dom.focus();
    const announcement = editorView!.dom.querySelector(".fragment-navigation-announcement")!;

    sendKey("ArrowDown");
    expect(onFragmentKeyboardPreview).toHaveBeenLastCalledWith("compute");
    expect(announcement.textContent).toBe("Compute instruction. Direct match.");
    sendKey(" ");
    sendKey("ArrowRight");
    expect(announcement.textContent).toBe("D. Direct match.");
    sendKey(" ");
    sendKey("ArrowRight");
    expect(announcement.textContent).toBe("A. Direct match.");
    sendKey(" ");
    expect(onFragmentClick.mock.calls).toEqual([["compute"], ["destination"], ["source"]]);

    sendKey("ArrowLeft");
    expect(onFragmentKeyboardPreview).toHaveBeenLastCalledWith("destination");
    sendKey("ArrowLeft");
    expect(onFragmentKeyboardPreview).toHaveBeenLastCalledWith("compute");
    sendKey("ArrowDown");
    sendKey("ArrowUp");
    expect(onFragmentKeyboardPreview).toHaveBeenLastCalledWith("compute");
  });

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

    editorView!.dom.focus();
    expect(onFragmentKeyboardPreview).toHaveBeenCalledExactlyOnceWith("label");
    expect(onFragmentClick).not.toHaveBeenCalled();
    expect(editorView!.dom.querySelector(".fragment-navigation-announcement")?.textContent).toBe(
      "Label Ball.new. Related context.",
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

    editorView!.dom.focus();
    expect(onFragmentKeyboardPreview).toHaveBeenCalledExactlyOnceWith("compute");

    editorView!.dom.blur();
    markFragments(["compute"], []);
    editorView!.dom.focus();
    expect(onFragmentKeyboardPreview).toHaveBeenLastCalledWith("compute");

    editorView!.dom.blur();
    markFragments(["destination"], ["block"]);
    editorView!.dom.focus();
    expect(onFragmentKeyboardPreview).toHaveBeenLastCalledWith("destination");
  });

  it("focuses and previews the marked range sharing a start with a smaller fragment", () => {
    const { sendKey, onFragmentKeyboardPreview, onFragmentClick } = createEditor();
    markFragments(["x", "outer"], ["a"]);

    editorView!.dom.focus();

    const announcement = editorView!.dom.querySelector(".fragment-navigation-announcement")!;
    expect(announcement.textContent).toBe("If statement. Direct match.");
    expect(onFragmentClick).not.toHaveBeenCalled();
    expect(onFragmentKeyboardPreview).toHaveBeenCalledExactlyOnceWith("outer");
    sendKey(" ");
    expect(onFragmentClick).toHaveBeenCalledExactlyOnceWith("outer");
    sendKey("ArrowRight");
    expect(onFragmentKeyboardPreview).toHaveBeenLastCalledWith("a");
  });

  it("retains the focused occurrence and follows a changed selection on re-entry", () => {
    const { sendKey, onFragmentClick } = createEditor();
    markFragments(["other-view"], ["y"]);
    editorView!.dom.focus();
    const announcement = editorView!.dom.querySelector(".fragment-navigation-announcement")!;
    expect(announcement.textContent).toBe("y. Related context.");

    sendKey("ArrowRight");
    editorView!.dom.blur();
    markFragments(["a", "bc"], ["y"]);
    editorView!.dom.focus();
    expect(announcement.textContent).toBe("a. Direct match.");

    editorView!.dom.blur();
    markFragments(["x"], ["a"]);
    editorView!.dom.focus();
    expect(announcement.textContent).toBe("x. Direct match.");
    expect(onFragmentClick).not.toHaveBeenCalled();
  });

  it("skips binary line addresses while navigating instructions and fields", () => {
    const { sendKey, onFragmentClick } = createEditor({
      syntax: "binary",
      text: "0000000000000000\n1110110000010000",
      fragmentTextMappings: [
        { fragmentId: "word-0", ranges: [{ startOffset: 0, endOffset: 15 }] },
        { fragmentId: "opcode-0", ranges: [{ startOffset: 0, endOffset: 0 }] },
        { fragmentId: "value-0", ranges: [{ startOffset: 1, endOffset: 15 }] },
        { fragmentId: "word-1", ranges: [{ startOffset: 17, endOffset: 32 }] },
        { fragmentId: "opcode-1", ranges: [{ startOffset: 17, endOffset: 19 }] },
        { fragmentId: "comp-1", ranges: [{ startOffset: 20, endOffset: 26 }] },
        { fragmentId: "dest-1", ranges: [{ startOffset: 27, endOffset: 29 }] },
        { fragmentId: "jump-1", ranges: [{ startOffset: 30, endOffset: 32 }] },
      ],
      lineNumberMappings: [
        { fragmentId: "line-address-0", lineNumber: 1 },
        { fragmentId: "line-address-1", lineNumber: 2 },
      ],
    });

    for (const key of [
      "ArrowRight",
      "ArrowRight",
      "ArrowRight",
      "ArrowDown",
      "ArrowRight",
      "ArrowUp",
    ]) {
      sendKey(key);
      sendKey(" ");
    }

    expect(onFragmentClick.mock.calls).toEqual([
      ["word-0"],
      ["opcode-0"],
      ["value-0"],
      ["word-1"],
      ["opcode-1"],
      ["word-0"],
    ]);
  });

  it("does not turn a line-number reference into a selectable line", () => {
    const lineContent: TextContent = {
      text: "first\nsecond",
      fragmentTextMappings: [],
      lineNumberMappings: [{ fragmentId: "line-target", lineNumber: 2 }],
    };
    const { sendKey, onFragmentKeyboardPreview, onFragmentClick } = createEditor(lineContent);

    sendKey("ArrowRight");
    sendKey(" ");

    expect(onFragmentKeyboardPreview).not.toHaveBeenCalled();
    expect(onFragmentClick).not.toHaveBeenCalled();
  });

  it("announces each focused fragment relative to the confirmed selection", () => {
    const { sendKey } = createEditor();
    editorView!.dom.focus();
    markFragments(["bc"], ["x"]);
    const announcement = editorView!.dom.querySelector(".fragment-navigation-announcement")!;

    sendKey("ArrowRight");
    expect(announcement.textContent).toBe("If statement. No match.");
    sendKey("ArrowRight");
    expect(announcement.textContent).toBe("a. No match.");
    sendKey("ArrowRight");
    expect(announcement.textContent).toBe("bc. Direct match.");
    sendKey("ArrowRight");
    expect(announcement.textContent).toBe("x. Related context.");
  });

  it("announces the return fragment and its operand from the viewport", () => {
    const { sendKey } = createEditor({
      text: "class Main {\n  return x + y;\n}",
      lineNumberMappings: [],
      fragmentTextMappings: [
        { fragmentId: "return", ranges: [{ startOffset: 15, endOffset: 27 }] },
        { fragmentId: "x", ranges: [{ startOffset: 22, endOffset: 22 }] },
      ],
    });
    markFragments([], ["return", "x"]);
    editorView!.dom.focus();

    const announcement = editorView!.dom.querySelector(".fragment-navigation-announcement")!;
    expect(document.activeElement).toBe(editorView!.dom);
    expect(editorView!.dom.getAttribute("role")).toBe("application");
    expect(announcement.textContent).toBe("Return statement. Related context.");

    sendKey("ArrowRight");
    expect(announcement.textContent).toBe("x. Related context.");
    expect(editorView!.state.selection.main.head).toBe(0);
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
    editorView!.dom.focus();
    sendKey("ArrowRight");
    expect(onFragmentKeyboardPreview).toHaveBeenLastCalledWith("outer");
    sendKey("ArrowRight");
    expect(onFragmentKeyboardPreview).toHaveBeenLastCalledWith("a");
    sendKey("ArrowRight");
    expect(onFragmentKeyboardPreview).toHaveBeenLastCalledWith("bc");
    sendKey(" ");
    expect(onFragmentClick).toHaveBeenLastCalledWith("bc");
    editorView!.dom.blur();
    expect(onFragmentKeyboardPreview).toHaveBeenLastCalledWith(null);
    editorView!.dom.focus();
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
    expect(onFragmentClick).toHaveBeenCalledExactlyOnceWith("outer");
  });
  it("selects outer fragments before nested fragments across lines and repeated ranges", () => {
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
    expect(onFragmentClick.mock.calls).toEqual([["outer"], ["a"], ["bc"], ["y"]]);
  });

  it("skips empty lines and enters the next mapped line at its first fragment", () => {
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
    sendKey("ArrowRight");
    sendKey("PageDown", true);
    expect(editorView!.scrollDOM.scrollLeft).toBeGreaterThan(0);
    editorView!.dom.dispatchEvent(new KeyboardEvent("keyup", { key: "PageDown", bubbles: true }));
    expect(onFragmentClick).not.toHaveBeenCalled();
    sendKey(" ");
    expect(onFragmentClick).toHaveBeenCalledExactlyOnceWith("a");
  });
});
