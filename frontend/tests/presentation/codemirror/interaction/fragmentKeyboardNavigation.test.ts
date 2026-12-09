// @vitest-environment jsdom
import { FragmentRangeIndex } from "../../../../src/presentation/codemirror/content/FragmentRangeIndex";
import { EditorState } from "@codemirror/state";
import { Decoration, EditorView } from "@codemirror/view";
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
    editorView!.scrollDOM.dispatchEvent(
      new KeyboardEvent("keydown", { key, altKey, bubbles: true, cancelable: true }),
    );
  };
  return { onFragmentClick, onFragmentKeyboardPreview, sendKey };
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
    editorView!.scrollDOM.focus();
    const announcement = editorView!.dom.querySelector(".fragment-navigation-announcement")!;

    sendKey("ArrowRight");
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

    editorView!.scrollDOM.focus();
    sendKey("ArrowRight");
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
    const { onFragmentKeyboardPreview, sendKey } = createEditor(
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

    editorView!.scrollDOM.focus();
    sendKey("ArrowRight");
    expect(onFragmentKeyboardPreview).toHaveBeenCalledExactlyOnceWith("compute");

    editorView!.scrollDOM.blur();
    markFragments(["compute"], []);
    editorView!.scrollDOM.focus();
    sendKey("ArrowRight");
    expect(onFragmentKeyboardPreview).toHaveBeenLastCalledWith("compute");

    editorView!.scrollDOM.blur();
    markFragments(["destination"], ["block"]);
    editorView!.scrollDOM.focus();
    sendKey("ArrowRight");
    expect(onFragmentKeyboardPreview).toHaveBeenLastCalledWith("destination");
  });

  it("focuses and previews the marked range sharing a start with a smaller fragment", () => {
    const { sendKey, onFragmentKeyboardPreview, onFragmentClick } = createEditor();
    markFragments(["x", "outer"], ["a"]);

    editorView!.scrollDOM.focus();
    sendKey("ArrowRight");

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
    editorView!.scrollDOM.focus();
    sendKey("ArrowRight");
    const announcement = editorView!.dom.querySelector(".fragment-navigation-announcement")!;
    expect(announcement.textContent).toBe("y. Related context.");

    sendKey("ArrowRight");
    editorView!.scrollDOM.blur();
    markFragments(["a", "bc"], ["y"]);
    editorView!.scrollDOM.focus();
    sendKey("ArrowRight");
    expect(announcement.textContent).toBe("a. Direct match.");

    editorView!.scrollDOM.blur();
    markFragments(["x"], ["a"]);
    editorView!.scrollDOM.focus();
    sendKey("ArrowRight");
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
    editorView!.scrollDOM.focus();
    const announcement = editorView!.dom.querySelector(".fragment-navigation-announcement")!;

    sendKey("ArrowRight");
    expect(announcement.textContent).toBe("If statement. No match.");
    markFragments(["bc"], ["x"]);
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
    editorView!.scrollDOM.focus();
    sendKey("ArrowRight");

    const announcement = editorView!.dom.querySelector(".fragment-navigation-announcement")!;
    expect(document.activeElement).toBe(editorView!.scrollDOM);
    expect(editorView!.scrollDOM.getAttribute("role")).toBe("application");
    expect(announcement.textContent).toBe("Return statement. Related context.");

    sendKey("ArrowRight");
    expect(announcement.textContent).toBe("x. Related context.");
    expect(editorView!.state.selection.main.head).toBe(0);
  });

  it("previews the same fragment that Space selects and clears preview on blur", () => {
    const { onFragmentClick, onFragmentKeyboardPreview, sendKey } = createEditor();
    editorView!.scrollDOM.focus();
    sendKey("ArrowRight");
    expect(onFragmentKeyboardPreview).toHaveBeenLastCalledWith("outer");
    sendKey("ArrowRight");
    expect(onFragmentKeyboardPreview).toHaveBeenLastCalledWith("a");
    sendKey("ArrowRight");
    expect(onFragmentKeyboardPreview).toHaveBeenLastCalledWith("bc");
    sendKey(" ");
    expect(onFragmentClick).toHaveBeenLastCalledWith("bc");
    editorView!.scrollDOM.blur();
    expect(onFragmentKeyboardPreview).toHaveBeenLastCalledWith(null);
    editorView!.scrollDOM.focus();
    sendKey("ArrowRight");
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
    editorView!.scrollDOM.dispatchEvent(
      new KeyboardEvent("keyup", { key: "PageDown", bubbles: true }),
    );
    expect(onFragmentClick).not.toHaveBeenCalled();
    sendKey(" ");
    expect(onFragmentClick).toHaveBeenCalledExactlyOnceWith("a");
  });
});
