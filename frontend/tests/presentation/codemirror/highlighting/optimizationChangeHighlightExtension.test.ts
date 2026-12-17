// @vitest-environment jsdom
import { EditorState, StateEffect } from "@codemirror/state";
import { EditorView } from "@codemirror/view";
import { describe, expect, it } from "vitest";
import { ADDED, REMOVED } from "../../../../src/presentation/model/OptimizationChangeHighlight";
import { optimizationChangeHighlightExtension } from "../../../../src/presentation/codemirror/highlighting/optimizationChangeHighlightExtension";
import { fragmentHighlightExtension } from "../../../../src/presentation/codemirror/highlighting/fragmentHighlightExtension";
import type { FragmentId } from "../../../../src/domain/model/fragment/FragmentId";
import type { TextContent } from "../../../../src/domain/model/representation/content/TextContent";

function changedTextSpans(textContent: TextContent, changedFragmentIds: ReadonlySet<FragmentId>) {
  const view = new EditorView({
    doc: textContent.text,
    extensions: [
      optimizationChangeHighlightExtension(textContent, {
        changedFragmentIds,
        ...REMOVED,
      }),
    ],
  });
  try {
    return Array.from(
      view.contentDOM.querySelectorAll(".optimization-change--before-text"),
      (span) => span.textContent,
    );
  } finally {
    view.destroy();
  }
}

describe("Optimization change text highlights", () => {
  it("marks only the selected fragment and keeps its inclusive end", () => {
    // Arrange
    const textContent = {
      text: "return 2 + 3;",
      lineNumberMappings: [],
      fragmentTextMappings: [
        { fragmentId: "changed", ranges: [{ startOffset: 7, endOffset: 11 }] },
        { fragmentId: "other", ranges: [{ startOffset: 7, endOffset: 7 }] },
      ],
    };

    // Act
    const spans = changedTextSpans(textContent, new Set(["changed"]));

    // Assert
    expect(spans).toEqual(["2 + 3"]);
  });

  it("does not mark an empty removal target", () => {
    // Arrange
    const textContent = { text: "return 0;", lineNumberMappings: [], fragmentTextMappings: [] };

    // Act
    const spans = changedTextSpans(textContent, new Set());

    // Assert
    expect(spans).toEqual([]);
  });

  it("marks the code in overlapping fragments once without indentation or blank lines", () => {
    // Arrange
    const text = "if (true) {\n\n  return 1;\n}";
    const textContent = {
      text,
      lineNumberMappings: [],
      fragmentTextMappings: [
        { fragmentId: "block", ranges: [{ startOffset: 0, endOffset: text.length - 1 }] },
        { fragmentId: "return", ranges: [{ startOffset: 15, endOffset: 23 }] },
      ],
    };

    // Act
    const spans = changedTextSpans(textContent, new Set(["block", "return"]));

    // Assert
    expect(spans).toEqual(["if (true) {", "return 1;", "}"]);
  });

  it("uses the next step's offsets when the editor receives its text after the extensions", () => {
    // Arrange
    const view = new EditorView({ doc: "return;" });
    const content = {
      text: "return value;",
      lineNumberMappings: [],
      fragmentTextMappings: [{ fragmentId: "value", ranges: [{ startOffset: 7, endOffset: 11 }] }],
    };
    const changes = optimizationChangeHighlightExtension(content, {
      changedFragmentIds: new Set(["value"]),
      ...ADDED,
    });

    try {
      // Act
      view.dispatch({ effects: StateEffect.reconfigure.of(changes) });
      view.dispatch({ changes: { from: 0, to: view.state.doc.length, insert: content.text } });

      // Assert
      const mark = view.contentDOM.querySelector(".optimization-change--after-text");
      expect(mark?.textContent).toBe("value");
    } finally {
      view.destroy();
    }
  });

  it("places change colors above selection and hover but below text", () => {
    // Arrange
    const textContent = {
      text: "return 2 + 3;",
      lineNumberMappings: [],
      fragmentTextMappings: [
        { fragmentId: "changed", ranges: [{ startOffset: 7, endOffset: 11 }] },
      ],
    };

    // Act
    const editorView = new EditorView({
      state: EditorState.create({
        doc: textContent.text,
        extensions: [
          optimizationChangeHighlightExtension(textContent, {
            changedFragmentIds: new Set(["changed"]),
            ...REMOVED,
          }),
          fragmentHighlightExtension(textContent),
        ],
      }),
    });
    try {
      // Assert
      const optimizationChangeLayer = editorView.scrollDOM.querySelector<HTMLElement>(
        ".optimization-change-layer",
      )!;
      expect(Number(optimizationChangeLayer.style.zIndex)).toBeLessThan(0);
      for (const highlightClassName of [
        "fragment-highlight",
        "fragment-contextual",
        "fragment-preview",
        "fragment-preview-contextual",
      ]) {
        const fragmentHighlightLayer = editorView.scrollDOM.querySelector<HTMLElement>(
          `.${highlightClassName}-layer`,
        )!;
        expect(Number(optimizationChangeLayer.style.zIndex)).toBeGreaterThan(
          Number(fragmentHighlightLayer.style.zIndex),
        );
      }
    } finally {
      editorView.destroy();
    }
  });
});
