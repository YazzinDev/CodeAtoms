// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { EditorSelection, EditorState } from "@codemirror/state";
import * as codemirrorView from "@codemirror/view";
import type { EditorView } from "@codemirror/view";
import {
  fragmentHighlightExtension,
  mergeConsecutiveRanges,
  setFragmentHighlights,
} from "../../../../src/presentation/codemirror/highlighting/fragmentHighlightExtension";
import type { FragmentHighlights } from "../../../../src/presentation/codemirror/highlighting/fragmentHighlightExtension";

vi.mock("@codemirror/view", async (importOriginal) => {
  const actual = await importOriginal<typeof codemirrorView>();
  return { ...actual, layer: vi.fn(actual.layer) };
});

const content = {
  text: "abcdefghij",
  lineNumberMappings: [],
  fragmentTextMappings: [
    { fragmentId: "parent", ranges: [{ startOffset: 0, endOffset: 9 }] },
    { fragmentId: "child", ranges: [{ startOffset: 3, endOffset: 5 }] },
    { fragmentId: "overlap", ranges: [{ startOffset: 5, endOffset: 7 }] },
    {
      fragmentId: "split",
      ranges: [
        { startOffset: 0, endOffset: 1 },
        { startOffset: 8, endOffset: 9 },
      ],
    },
  ],
};

function highlights(overrides: Partial<FragmentHighlights> = {}): FragmentHighlights {
  return {
    selectedDirectFragmentIds: new Set(),
    selectedContextualFragmentIds: new Set(),
    previewDirectFragmentIds: new Set(),
    previewContextualFragmentIds: new Set(),
    ...overrides,
  };
}

function createHighlightEditor(textContent = content) {
  const field = fragmentHighlightExtension(textContent);
  let state = EditorState.create({ doc: textContent.text, extensions: [field] });
  return {
    field,
    get state() {
      return state;
    },
    apply(selection: Partial<FragmentHighlights>) {
      state = state.update({ effects: setFragmentHighlights.of(highlights(selection)) }).state;
      const ranges = state.field(field);
      const layerRanges = [
        [ranges.selectedDirectRanges, "fragment-highlight"],
        [ranges.selectedContextualRanges, "fragment-contextual"],
        [ranges.previewDirectRanges, "fragment-preview"],
        [ranges.previewContextualRanges, "fragment-preview-contextual"],
      ] as const;
      return layerRanges.flatMap(([selections, className]) =>
        selections.map((textRange) => [textRange.from, textRange.to, className] as const),
      );
    },
  };
}

afterEach(() => {
  vi.restoreAllMocks();
  vi.clearAllMocks();
});

describe("fragmentHighlightExtension", () => {
  it("highlights a mapped line number and keeps its text separately selectable", () => {
    // Arrange
    const binaryContent = {
      text: "0000000000000000\n0000000000000001",
      fragmentTextMappings: [
        { fragmentId: "instruction", ranges: [{ startOffset: 17, endOffset: 32 }] },
      ],
      lineNumberMappings: [{ fragmentId: "line-address", lineNumber: 2 }],
    };
    const highlightField = fragmentHighlightExtension(binaryContent);
    const view = new codemirrorView.EditorView({
      state: EditorState.create({
        doc: binaryContent.text,
        extensions: [codemirrorView.lineNumbers(), highlightField],
      }),
      parent: document.body,
    });
    try {
      // Act
      view.dispatch({
        effects: setFragmentHighlights.of(
          highlights({
            selectedDirectFragmentIds: new Set(["line-address"]),
            previewDirectFragmentIds: new Set(["line-address"]),
          }),
        ),
      });

      // Assert
      expect(view.dom.querySelector(".cm-lineNumbers .fragment-highlight")?.textContent).toBe("2");
      expect(view.state.field(highlightField).selectedDirectRanges).toEqual([]);

      view.dispatch({
        effects: setFragmentHighlights.of(
          highlights({
            selectedDirectFragmentIds: new Set(["instruction"]),
            previewDirectFragmentIds: new Set(["line-address"]),
          }),
        ),
      });
      expect(view.dom.querySelector(".cm-lineNumbers .fragment-highlight")).toBeNull();
      expect(view.dom.querySelector(".cm-lineNumbers .fragment-preview")?.textContent).toBe("2");
      expect(
        view.state
          .field(highlightField)
          .selectedDirectRanges.map((range) => [range.from, range.to]),
      ).toEqual([[17, 33]]);

      view.dispatch({ effects: setFragmentHighlights.of(highlights()) });
      expect(view.dom.querySelector(".cm-lineNumbers .fragment-preview")).toBeNull();
    } finally {
      view.destroy();
    }
  });

  it.each([
    {
      scenario: "keeps a complete preview beneath selected portions",
      selection: {
        selectedDirectFragmentIds: new Set(["split", "child"]),
        previewDirectFragmentIds: new Set(["parent"]),
      },
      expected: [
        [0, 2, "fragment-highlight"],
        [3, 6, "fragment-highlight"],
        [8, 10, "fragment-highlight"],
        [0, 10, "fragment-preview"],
      ],
    },
    {
      scenario: "keeps contextual previews beneath selection and context",
      selection: {
        selectedDirectFragmentIds: new Set(["child"]),
        selectedContextualFragmentIds: new Set(["overlap"]),
        previewContextualFragmentIds: new Set(["parent"]),
      },
      expected: [
        [3, 6, "fragment-highlight"],
        [5, 8, "fragment-contextual"],
        [0, 10, "fragment-preview-contextual"],
      ],
    },
    {
      scenario: "keeps the parent preview intact around a selected child",
      selection: {
        selectedDirectFragmentIds: new Set(["child"]),
        previewDirectFragmentIds: new Set(["parent"]),
      },
      expected: [
        [3, 6, "fragment-highlight"],
        [0, 10, "fragment-preview"],
      ],
    },
    {
      scenario: "preserves context alongside hover",
      selection: {
        selectedContextualFragmentIds: new Set(["parent"]),
        previewDirectFragmentIds: new Set(["child"]),
      },
      expected: [
        [0, 10, "fragment-contextual"],
        [3, 6, "fragment-preview"],
      ],
    },
    {
      scenario: "preserves context beneath direct selection",
      selection: {
        selectedContextualFragmentIds: new Set(["parent"]),
        selectedDirectFragmentIds: new Set(["child"]),
      },
      expected: [
        [3, 6, "fragment-highlight"],
        [0, 10, "fragment-contextual"],
      ],
    },
    {
      scenario: "preserves context beneath direct preview",
      selection: {
        previewContextualFragmentIds: new Set(["parent"]),
        previewDirectFragmentIds: new Set(["child"]),
      },
      expected: [
        [3, 6, "fragment-preview"],
        [0, 10, "fragment-preview-contextual"],
      ],
    },
    {
      scenario: "merges overlapping previews without stacking opacity",
      selection: { previewDirectFragmentIds: new Set(["child", "overlap"]) },
      expected: [[3, 8, "fragment-preview"]],
    },
    {
      scenario: "supports disjoint ranges and ignores foreign fragments",
      selection: { previewDirectFragmentIds: new Set(["split", "AST_NODE"]) },
      expected: [
        [0, 2, "fragment-preview"],
        [8, 10, "fragment-preview"],
      ],
    },
  ])("$scenario", ({ selection, expected }) => {
    // Arrange
    const editor = createHighlightEditor();

    // Act
    const ranges = editor.apply(selection);

    // Assert
    expect(ranges).toEqual(expected);
  });

  it.each([
    {
      scenario: "retains context after hover leaves",
      initial: {
        selectedContextualFragmentIds: new Set(["parent"]),
        previewDirectFragmentIds: new Set(["child"]),
      },
      next: { selectedContextualFragmentIds: new Set(["parent"]) },
      expected: [[0, 10, "fragment-contextual"]],
    },
    {
      scenario: "confirms a preview as selection",
      initial: { previewDirectFragmentIds: new Set(["parent"]) },
      next: { selectedDirectFragmentIds: new Set(["parent"]) },
      expected: [[0, 10, "fragment-highlight"]],
    },
    {
      scenario: "previews an already selected fragment",
      initial: { selectedDirectFragmentIds: new Set(["parent"]) },
      next: {
        selectedDirectFragmentIds: new Set(["parent"]),
        previewDirectFragmentIds: new Set(["parent"]),
      },
      expected: [
        [0, 10, "fragment-highlight"],
        [0, 10, "fragment-preview"],
      ],
    },
    {
      scenario: "clears selection and preview",
      initial: {
        selectedDirectFragmentIds: new Set(["parent"]),
        previewDirectFragmentIds: new Set(["parent"]),
      },
      next: {},
      expected: [],
    },
  ])("$scenario", ({ initial, next, expected }) => {
    // Arrange
    const editor = createHighlightEditor();
    editor.apply(initial);

    // Act
    const ranges = editor.apply(next);

    // Assert
    expect(ranges).toEqual(expected);
  });

  it("draws selection above previews and all highlight layers behind text", () => {
    // Arrange
    const editor = createHighlightEditor();
    const view = new codemirrorView.EditorView({ state: editor.state });
    try {
      // Act
      const selection = view.scrollDOM.querySelector<HTMLElement>(".fragment-highlight-layer")!;
      const preview = view.scrollDOM.querySelector<HTMLElement>(".fragment-preview-layer")!;
      const context = view.scrollDOM.querySelector<HTMLElement>(".fragment-contextual-layer")!;
      const previewContext = view.scrollDOM.querySelector<HTMLElement>(
        ".fragment-preview-contextual-layer",
      )!;

      // Assert
      expect(Number(selection.style.zIndex)).toBeLessThan(0);
      expect(Number(selection.style.zIndex)).toBeGreaterThan(Number(context.style.zIndex));
      expect(Number(context.style.zIndex)).toBeGreaterThan(Number(preview.style.zIndex));
      expect(Number(preview.style.zIndex)).toBeGreaterThan(Number(previewContext.style.zIndex));
    } finally {
      view.destroy();
    }
  });

  it("passes each highlight layer's text ranges to CodeMirror", () => {
    // Arrange
    const markerSpy = vi.spyOn(codemirrorView.RectangleMarker, "forRange").mockReturnValue([]);
    const editor = createHighlightEditor();
    editor.apply({
      selectedDirectFragmentIds: new Set(["child"]),
      selectedContextualFragmentIds: new Set(["overlap"]),
      previewDirectFragmentIds: new Set(["parent"]),
      previewContextualFragmentIds: new Set(["split"]),
    });
    const configs = vi.mocked(codemirrorView.layer).mock.calls.map(([config]) => config);

    // Act
    for (const config of configs) {
      config.markers({ state: editor.state } as EditorView);
    }

    // Assert
    const requestedHighlightRanges = markerSpy.mock.calls.map(
      ([, highlightClassName, textRange]) => [highlightClassName, textRange.from, textRange.to],
    );
    expect(requestedHighlightRanges).toHaveLength(5);
    expect(requestedHighlightRanges).toEqual(
      expect.arrayContaining([
        ["fragment-highlight", 3, 6],
        ["fragment-contextual", 5, 8],
        ["fragment-preview", 0, 10],
        ["fragment-preview-contextual", 0, 2],
        ["fragment-preview-contextual", 8, 10],
      ]),
    );
  });

  it("uses the last highlight effect in a transaction", () => {
    // Arrange
    const editor = createHighlightEditor();

    // Act
    const state = editor.state.update({
      effects: [
        setFragmentHighlights.of(highlights({ previewDirectFragmentIds: new Set(["child"]) })),
        setFragmentHighlights.of(highlights({ previewDirectFragmentIds: new Set(["parent"]) })),
      ],
    }).state;

    // Assert
    expect(
      state.field(editor.field).previewDirectRanges.map((range) => [range.from, range.to]),
    ).toEqual([[0, 10]]);
  });

  it("preserves highlight ranges through unrelated selection transactions", () => {
    // Arrange
    const editor = createHighlightEditor();
    editor.apply({ previewDirectFragmentIds: new Set(["parent"]) });

    // Act
    const state = editor.state.update({ selection: { anchor: 5 } }).state;

    // Assert
    expect(
      state.field(editor.field).previewDirectRanges.map((range) => [range.from, range.to]),
    ).toEqual([[0, 10]]);
    expect(state.selection.main.head).toBe(5);
  });

  it.each([
    {
      scenario: "joins instructions separated by whitespace",
      text: "pop temp 0\npop pointer 1\npush temp 0\npop that 0",
      bounds: [
        [0, 10],
        [11, 24],
        [25, 36],
        [37, 47],
      ],
      expected: [[0, 47]],
    },
    {
      scenario: "keeps instructions separated by a comment",
      text: "pop temp 0\n// intermediate non-empty comment\npop that 0",
      bounds: [
        [0, 10],
        [45, 55],
      ],
      expected: [
        [0, 10],
        [45, 55],
      ],
    },
  ])("$scenario", ({ text, bounds, expected }) => {
    // Arrange
    const ranges = bounds.map(([start, end]) => EditorSelection.range(start, end));

    // Act
    const merged = mergeConsecutiveRanges(ranges, text);

    // Assert
    expect(merged.map((range) => [range.from, range.to])).toEqual(expected);
  });

  it("merges consecutive multiline contextual fragments into one interval", () => {
    // Arrange
    const textContent = {
      text: "pop temp 0\npop pointer 1\npush temp 0\npop that 0",
      lineNumberMappings: [],
      fragmentTextMappings: [
        { fragmentId: "vm_1", ranges: [{ startOffset: 0, endOffset: 9 }] },
        { fragmentId: "vm_2", ranges: [{ startOffset: 11, endOffset: 23 }] },
        { fragmentId: "vm_3", ranges: [{ startOffset: 25, endOffset: 35 }] },
        { fragmentId: "vm_4", ranges: [{ startOffset: 37, endOffset: 46 }] },
      ],
    };
    const editor = createHighlightEditor(textContent);

    // Act
    const ranges = editor.apply({
      selectedContextualFragmentIds: new Set(["vm_1", "vm_2", "vm_3", "vm_4"]),
    });

    // Assert
    expect(ranges).toEqual([[0, 47, "fragment-contextual"]]);
  });

  it.each([
    {
      scenario: "a whole instruction",
      text: "push constant 5\npop local 0",
      start: 0,
      end: 14,
      left: 20,
      width: 80,
      preview: false,
    },
    {
      scenario: "an inline expression",
      text: "let a[i] = 5;",
      start: 6,
      end: 6,
      left: 50,
      width: 10,
      preview: false,
    },
    {
      scenario: "a selected and hovered instruction",
      text: "push constant 5\npop local 0",
      start: 0,
      end: 14,
      left: 20,
      width: 80,
      preview: true,
    },
  ])(
    "keeps CodeMirror's text bounds for $scenario",
    ({ text, start, end, left, width, preview }) => {
      // Arrange
      const textBounds = new codemirrorView.RectangleMarker(
        "fragment-highlight",
        left,
        0,
        width,
        20,
      );
      vi.spyOn(codemirrorView.RectangleMarker, "forRange").mockReturnValue([textBounds]);
      const editor = createHighlightEditor({
        text,
        lineNumberMappings: [],
        fragmentTextMappings: [
          { fragmentId: "selected", ranges: [{ startOffset: start, endOffset: end }] },
        ],
      });
      editor.apply({
        selectedDirectFragmentIds: new Set(["selected"]),
        previewDirectFragmentIds: new Set(preview ? ["selected"] : []),
      });
      const directLayer = vi
        .mocked(codemirrorView.layer)
        .mock.calls.map(([config]) => config)
        .find((config) => config.class === "fragment-highlight-layer")!;

      // Act
      const markers = directLayer.markers({ state: editor.state } as EditorView);

      // Assert
      expect(markers).toHaveLength(1);
      expect(markers[0]).toMatchObject({
        className: "fragment-highlight",
        left: textBounds.left,
        width: textBounds.width,
      });
    },
  );

  it("trims whitespace from each line's underline and keeps the pointer over the whole fragment", () => {
    // Arrange
    const text = "xx\n\t  push\tconstant 5 \n\n\tpop local 0  \nxx";
    const editor = createHighlightEditor({
      text,
      lineNumberMappings: [],
      fragmentTextMappings: [
        { fragmentId: "instruction-block", ranges: [{ startOffset: 3, endOffset: 37 }] },
      ],
    });

    // Act
    editor.apply({ hoveredFragmentId: "instruction-block" });
    const decorations = editor.state.field(editor.field).hoverLinkDecorations;
    const hoverLinkDecorations: { from: number; to: number; className?: string }[] = [];
    decorations.between(0, text.length, (from, to, decoration) => {
      hoverLinkDecorations.push({ from, to, className: decoration.spec.class });
    });

    // Assert
    expect(hoverLinkDecorations).toEqual([
      { from: 3, to: 38, className: "cm-fragment-hovered-link" },
      { from: 6, to: 21, className: "cm-fragment-hover-underline" },
      { from: 25, to: 36, className: "cm-fragment-hover-underline" },
    ]);
  });
});
