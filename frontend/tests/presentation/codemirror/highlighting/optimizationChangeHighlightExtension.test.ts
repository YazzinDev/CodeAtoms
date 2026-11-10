// @vitest-environment jsdom
import { EditorState } from "@codemirror/state";
import { EditorView } from "@codemirror/view";
import * as codemirrorView from "@codemirror/view";
import { afterEach, describe, expect, it, vi } from "vitest";
import { optimizationChangeHighlightExtension } from "../../../../src/presentation/codemirror/highlighting/optimizationChangeHighlightExtension";
import { fragmentHighlightExtension } from "../../../../src/presentation/codemirror/highlighting/fragmentHighlightExtension";
import type { FragmentId } from "../../../../src/domain/model/fragment/FragmentId";
import type { TextContent } from "../../../../src/domain/model/representation/content/TextContent";

vi.mock("@codemirror/view", async (importOriginal) => {
  const codemirrorExports = await importOriginal<typeof codemirrorView>();
  return { ...codemirrorExports, layer: vi.fn(codemirrorExports.layer) };
});

function drawOptimizationChangeRanges(
  textContent: TextContent,
  changedFragmentIds: ReadonlySet<FragmentId>,
) {
  const rectangleMarkerSpy = vi
    .spyOn(codemirrorView.RectangleMarker, "forRange")
    .mockReturnValue([]);
  const optimizationChangeExtension = optimizationChangeHighlightExtension(textContent, {
    changedFragmentIds,
    className: "optimization-change--before",
  });
  const editorState = EditorState.create({
    doc: textContent.text,
    extensions: [optimizationChangeExtension],
  });
  const optimizationChangeLayer = vi.mocked(codemirrorView.layer).mock.calls.at(-1)![0];
  optimizationChangeLayer.markers({ state: editorState } as EditorView);
  return rectangleMarkerSpy.mock.calls.map(([, className, textRange]) => [
    textRange.from,
    textRange.to,
    className,
  ]);
}

describe("Optimization change text highlights", () => {
  afterEach(() => {
    vi.restoreAllMocks();
    vi.clearAllMocks();
  });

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
    const markers = drawOptimizationChangeRanges(textContent, new Set(["changed"]));

    // Assert
    expect(markers).toEqual([[7, 12, "optimization-change--before"]]);
  });

  it("does not mark an empty removal target", () => {
    // Arrange
    const textContent = { text: "return 0;", lineNumberMappings: [], fragmentTextMappings: [] };

    // Act
    const markers = drawOptimizationChangeRanges(textContent, new Set());

    // Assert
    expect(markers).toEqual([]);
  });

  it("keeps multiline changes on text and draws overlapping fragments only once", () => {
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
    const markers = drawOptimizationChangeRanges(textContent, new Set(["block", "return"]));

    // Assert
    expect(markers).toEqual([
      [0, 11, "optimization-change--before"],
      [13, 24, "optimization-change--before"],
      [25, 26, "optimization-change--before"],
    ]);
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
            className: "optimization-change--before",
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
