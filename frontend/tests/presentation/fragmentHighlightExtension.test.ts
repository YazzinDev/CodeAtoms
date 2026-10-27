import { afterEach, describe, expect, it, vi } from "vitest";
import { EditorSelection, EditorState } from "@codemirror/state";
import * as codemirrorView from "@codemirror/view";
import type { EditorView, ViewUpdate } from "@codemirror/view";
import {
  fragmentHighlightExtension,
  mergeConsecutiveRanges,
  setFragmentHighlights,
} from "../../src/presentation/codemirror/fragmentHighlightExtension";
import type { FragmentHighlights } from "../../src/presentation/codemirror/fragmentHighlightExtension";

vi.mock("@codemirror/view", async (importOriginal) => {
  const actual = await importOriginal<typeof codemirrorView>();
  return { ...actual, layer: vi.fn(actual.layer) };
});

const content = {
  text: "abcdefghij",
  fragmentMappings: [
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

function setup() {
  const field = fragmentHighlightExtension(content);
  let state = EditorState.create({ doc: content.text, extensions: [field] });
  const update = (highlights: Partial<FragmentHighlights>) => {
    state = state.update({
      effects: setFragmentHighlights.of({
        selectedDirectFragmentIds: new Set(),
        selectedContextualFragmentIds: new Set(),
        previewDirectFragmentIds: new Set(),
        previewContextualFragmentIds: new Set(),
        ...highlights,
      }),
    }).state;
    const ranges: [number, number, string][] = [];
    const classes = {
      selectedDirectRanges: "fragment-highlight",
      selectedContextualRanges: "fragment-contextual",
      previewDirectRanges: "fragment-preview",
      previewContextualRanges: "fragment-preview-contextual",
    };
    for (const [key, layer] of Object.entries(state.field(field))) {
      if (key in classes) {
        for (const range of layer as readonly SelectionRange[]) {
          ranges.push([range.from, range.to, classes[key as keyof typeof classes]]);
        }
      }
    }
    ranges.sort((a, b) => a[0] - b[0] || a[1] - b[1] || a[2].localeCompare(b[2]));
    return ranges;
  };
  return { update };
}

describe("fragmentHighlightExtension", () => {
  afterEach(() => {
    vi.restoreAllMocks();
    vi.clearAllMocks();
  });

  it("keeps a complete preview underneath several selected portions", () => {
    expect(
      setup().update({
        selectedDirectFragmentIds: new Set(["split", "child"]),
        previewDirectFragmentIds: new Set(["parent"]),
      }),
    ).toEqual([
      [0, 2, "fragment-highlight"],
      [0, 10, "fragment-preview"],
      [3, 6, "fragment-highlight"],
      [8, 10, "fragment-highlight"],
    ]);
  });

  it("keeps contextual previews underneath confirmed selection and context", () => {
    expect(
      setup().update({
        selectedDirectFragmentIds: new Set(["child"]),
        selectedContextualFragmentIds: new Set(["overlap"]),
        previewContextualFragmentIds: new Set(["parent"]),
      }),
    ).toEqual([
      [0, 10, "fragment-preview-contextual"],
      [3, 6, "fragment-highlight"],
      [5, 8, "fragment-contextual"],
    ]);
  });

  it("keeps the parent preview intact when a child is selected", () => {
    expect(
      setup().update({
        selectedDirectFragmentIds: new Set(["child"]),
        previewDirectFragmentIds: new Set(["parent"]),
      }),
    ).toEqual([
      [0, 10, "fragment-preview"],
      [3, 6, "fragment-highlight"],
    ]);
  });

  it("keeps the contextual outline alongside the hover background", () => {
    const { update } = setup();
    expect(
      update({
        selectedContextualFragmentIds: new Set(["parent"]),
        previewDirectFragmentIds: new Set(["child"]),
      }),
    ).toEqual([
      [0, 10, "fragment-contextual"],
      [3, 6, "fragment-preview"],
    ]);
    expect(update({ selectedContextualFragmentIds: new Set(["parent"]) })).toEqual([
      [0, 10, "fragment-contextual"],
    ]);
  });

  it("preserves contextual ranges beneath direct highlights and previews", () => {
    expect(
      setup().update({
        selectedContextualFragmentIds: new Set(["parent"]),
        selectedDirectFragmentIds: new Set(["child"]),
      }),
    ).toEqual([
      [0, 10, "fragment-contextual"],
      [3, 6, "fragment-highlight"],
    ]);
    expect(
      setup().update({
        previewContextualFragmentIds: new Set(["parent"]),
        previewDirectFragmentIds: new Set(["child"]),
      }),
    ).toEqual([
      [0, 10, "fragment-preview-contextual"],
      [3, 6, "fragment-preview"],
    ]);
  });

  it("merges overlapping previews so their opacity does not stack", () => {
    expect(
      setup().update({
        previewDirectFragmentIds: new Set(["child", "overlap"]),
      }),
    ).toEqual([[3, 8, "fragment-preview"]]);
  });

  it("handles multiple ranges per fragment and ignores IDs belonging to other views", () => {
    expect(
      setup().update({
        previewDirectFragmentIds: new Set(["split", "AST_NODE"]),
      }),
    ).toEqual([
      [0, 2, "fragment-preview"],
      [8, 10, "fragment-preview"],
    ]);
  });

  it("clears the preview and confirms a new selection using the same field", () => {
    const { update } = setup();
    expect(update({ previewDirectFragmentIds: new Set(["parent"]) })).toEqual([
      [0, 10, "fragment-preview"],
    ]);
    expect(update({ selectedDirectFragmentIds: new Set(["parent"]) })).toEqual([
      [0, 10, "fragment-highlight"],
    ]);
    expect(
      update({
        selectedDirectFragmentIds: new Set(["parent"]),
        previewDirectFragmentIds: new Set(["parent"]),
      }),
    ).toEqual([
      [0, 10, "fragment-highlight"],
      [0, 10, "fragment-preview"],
    ]);
    expect(update({})).toEqual([]);
  });

  it("registers selection layers before preview layers and delegates rectangle geometry", () => {
    const layerSpy = vi.mocked(codemirrorView.layer);
    const markerSpy = vi.spyOn(codemirrorView.RectangleMarker, "forRange").mockReturnValue([]);
    const field = fragmentHighlightExtension(content);
    const startState = EditorState.create({
      doc: content.text,
      extensions: [field],
    });
    const state = startState.update({
      effects: setFragmentHighlights.of({
        selectedDirectFragmentIds: new Set(["child"]),
        selectedContextualFragmentIds: new Set(["overlap"]),
        previewDirectFragmentIds: new Set(["parent"]),
        previewContextualFragmentIds: new Set(["split"]),
      }),
    }).state;
    const configs = layerSpy.mock.calls.map(([config]) => config);
    expect(configs.map((config) => [config.class, config.above])).toEqual([
      ["fragment-highlight-layer", false],
      ["fragment-contextual-layer", false],
      ["fragment-preview-layer", false],
      ["fragment-preview-contextual-layer", false],
    ]);
    for (const config of configs) {
      expect(config.update({ startState, state } as ViewUpdate, {} as HTMLElement)).toBe(true);
      expect(config.update({ startState: state, state } as ViewUpdate, {} as HTMLElement)).toBe(
        false,
      );
      config.markers({ state } as EditorView);
    }
    expect(
      markerSpy.mock.calls.map(([, className, range]) => [className, range.from, range.to]),
    ).toEqual([
      ["fragment-highlight", 3, 6],
      ["fragment-contextual", 5, 8],
      ["fragment-preview", 0, 10],
      ["fragment-preview-contextual", 0, 2],
      ["fragment-preview-contextual", 8, 10],
    ]);
    expect(state.selection.eq(startState.selection)).toBe(true);
  });

  it("uses the last highlight effect and preserves layers on unrelated transactions", () => {
    const field = fragmentHighlightExtension(content);
    const initial = EditorState.create({
      doc: content.text,
      extensions: [field],
    });
    const highlights: FragmentHighlights = {
      selectedDirectFragmentIds: new Set(),
      selectedContextualFragmentIds: new Set(),
      previewDirectFragmentIds: new Set(["child"]),
      previewContextualFragmentIds: new Set(),
    };
    const state = initial.update({
      effects: [
        setFragmentHighlights.of(
          highlights,
        ),
        setFragmentHighlights.of({
          ...highlights,
          previewDirectFragmentIds: new Set(["parent"]),
        }),
      ],
    }).state;
    expect(state.field(field).previewDirectRanges.map((range) => [range.from, range.to])).toEqual([
      [0, 10],
    ]);
    expect(state.update({ selection: { anchor: 5 } }).state.field(field)).toBe(state.field(field));
  });

  it("merges consecutive contextual ranges separated by whitespace into a single bounding box interval", () => {
    const text = "pop temp 0\npop pointer 1\npush temp 0\npop that 0";
    const ranges = [
      EditorSelection.range(0, 10),
      EditorSelection.range(11, 24),
      EditorSelection.range(25, 36),
      EditorSelection.range(37, 47),
    ];

    const merged = mergeConsecutiveRanges(ranges, text);
    expect(merged).toHaveLength(1);
    expect(merged[0].from).toBe(0);
    expect(merged[0].to).toBe(47);
  });

  it("preserves separate intervals when text between contextual ranges contains substantive code", () => {
    const text = "pop temp 0\n// intermediate non-empty comment\npop that 0";
    const ranges = [EditorSelection.range(0, 10), EditorSelection.range(46, 56)];

    const merged = mergeConsecutiveRanges(ranges, text);
    expect(merged).toHaveLength(2);
    expect(merged[0].from).toBe(0);
    expect(merged[0].to).toBe(10);
    expect(merged[1].from).toBe(46);
    expect(merged[1].to).toBe(56);
  });

  it("merges multi-line contextual instructions into a single range in the extension", () => {
    const multiLineContent = {
      text: "pop temp 0\npop pointer 1\npush temp 0\npop that 0",
      fragmentMappings: [
        { fragmentId: "vm_1", ranges: [{ startOffset: 0, endOffset: 9 }] },
        { fragmentId: "vm_2", ranges: [{ startOffset: 11, endOffset: 23 }] },
        { fragmentId: "vm_3", ranges: [{ startOffset: 25, endOffset: 35 }] },
        { fragmentId: "vm_4", ranges: [{ startOffset: 37, endOffset: 46 }] },
      ],
    };

    const field = fragmentHighlightExtension(multiLineContent);
    const startState = EditorState.create({
      doc: multiLineContent.text,
      extensions: [field],
    });

    const state = startState.update({
      effects: setFragmentHighlights.of({
        selectedDirectFragmentIds: new Set(),
        selectedContextualFragmentIds: new Set(["vm_1", "vm_2", "vm_3", "vm_4"]),
        previewDirectFragmentIds: new Set(),
        previewContextualFragmentIds: new Set(),
      }),
    }).state;

    const contextualRanges = state.field(field).selectedContextualRanges;
    expect(contextualRanges).toHaveLength(1);
    expect(contextualRanges[0].from).toBe(0);
    expect(contextualRanges[0].to).toBe(47);
  });

  it("extends direct markers across the whole line when covering the line alone", () => {
    const layerSpy = vi.mocked(codemirrorView.layer);
    vi.spyOn(codemirrorView.RectangleMarker, "forRange").mockImplementation((_view, className) => [
      new codemirrorView.RectangleMarker(className, 20, 0, 80, 20),
    ]);

    const vmContent = {
      text: "push constant 5\npop local 0",
      fragmentMappings: [{ fragmentId: "vm_val", ranges: [{ startOffset: 0, endOffset: 14 }] }],
    };

    const field = fragmentHighlightExtension(vmContent);
    const startState = EditorState.create({
      doc: vmContent.text,
      extensions: [field],
    });

    const state = startState.update({
      effects: setFragmentHighlights.of({
        selectedDirectFragmentIds: new Set(["vm_val"]),
        selectedContextualFragmentIds: new Set(),
        previewDirectFragmentIds: new Set(),
        previewContextualFragmentIds: new Set(),
      }),
    }).state;

    const mockView = {
      state,
      scrollDOM: { clientWidth: 400 },
      contentDOM: { scrollWidth: 400, clientWidth: 400 },
    } as unknown as EditorView;

    const directLayerConfig = layerSpy.mock.calls
      .map(([config]) => config)
      .find((config) => config.class === "fragment-highlight-layer");

    expect(directLayerConfig).toBeDefined();
    const markers = directLayerConfig!.markers(mockView);
    expect(markers).toHaveLength(1);
    expect(markers[0].className).toContain("fragment-full-line");
    expect(markers[0].width).toBe(380);
  });

  it("does not extend direct markers across line when covering only partial inline expressions", () => {
    const layerSpy = vi.mocked(codemirrorView.layer);
    vi.spyOn(codemirrorView.RectangleMarker, "forRange").mockImplementation((_view, className) => [
      new codemirrorView.RectangleMarker(className, 50, 0, 10, 20),
    ]);

    const jackContent = {
      text: "let a[i] = 5;",
      fragmentMappings: [{ fragmentId: "j_idx", ranges: [{ startOffset: 6, endOffset: 6 }] }],
    };

    const field = fragmentHighlightExtension(jackContent);
    const startState = EditorState.create({
      doc: jackContent.text,
      extensions: [field],
    });

    const state = startState.update({
      effects: setFragmentHighlights.of({
        selectedDirectFragmentIds: new Set(["j_idx"]),
        selectedContextualFragmentIds: new Set(),
        previewDirectFragmentIds: new Set(),
        previewContextualFragmentIds: new Set(),
      }),
    }).state;

    const mockView = {
      state,
      scrollDOM: { clientWidth: 400 },
      contentDOM: { scrollWidth: 400, clientWidth: 400 },
    } as unknown as EditorView;

    const directLayerConfig = layerSpy.mock.calls
      .map(([config]) => config)
      .find((config) => config.class === "fragment-highlight-layer");

    expect(directLayerConfig).toBeDefined();
    const markers = directLayerConfig!.markers(mockView);
    expect(markers).toHaveLength(1);
    expect(markers[0].className).not.toContain("fragment-full-line");
    expect(markers[0].width).toBe(10);
  });

  it("maintains direct marker and full line extension when hovering over an already selected fragment", () => {
    const layerSpy = vi.mocked(codemirrorView.layer);
    vi.spyOn(codemirrorView.RectangleMarker, "forRange").mockImplementation((_view, className) => [
      new codemirrorView.RectangleMarker(className, 20, 0, 80, 20),
    ]);

    const vmContent = {
      text: "push constant 5\npop local 0",
      fragmentMappings: [{ fragmentId: "vm_val", ranges: [{ startOffset: 0, endOffset: 14 }] }],
    };

    const field = fragmentHighlightExtension(vmContent);
    const startState = EditorState.create({
      doc: vmContent.text,
      extensions: [field],
    });

    const state = startState.update({
      effects: setFragmentHighlights.of({
        selectedDirectFragmentIds: new Set(["vm_val"]),
        selectedContextualFragmentIds: new Set(),
        previewDirectFragmentIds: new Set(["vm_val"]),
        previewContextualFragmentIds: new Set(),
      }),
    }).state;

    const mockView = {
      state,
      scrollDOM: { clientWidth: 400 },
      contentDOM: { scrollWidth: 400, clientWidth: 400 },
    } as unknown as EditorView;

    const directLayerConfig = layerSpy.mock.calls
      .map(([config]) => config)
      .find((config) => config.class === "fragment-highlight-layer");

    expect(directLayerConfig).toBeDefined();
    const markers = directLayerConfig!.markers(mockView);
    expect(markers).toHaveLength(1);
    expect(markers[0].className).toBe("fragment-highlight fragment-full-line");
    expect(markers[0].className).not.toContain("fragment-highlight--hovered");
    expect(markers[0].width).toBe(380);
  });

  it("provides hover link underline decorations for the hovered fragment", () => {
    const field = fragmentHighlightExtension(content);
    let state = EditorState.create({ doc: content.text, extensions: [field] });
    state = state.update({
      effects: setFragmentHighlights.of({
        selectedDirectFragmentIds: new Set(),
        selectedContextualFragmentIds: new Set(),
        previewDirectFragmentIds: new Set(),
        previewContextualFragmentIds: new Set(),
        hoveredFragmentId: "child",
      }),
    }).state;

    const decorations = state.field(field).hoverLinkDecorations;
    const marks: { from: number; to: number; className?: string }[] = [];
    decorations.between(0, 10, (from, to, value) => {
      marks.push({ from, to, className: (value.spec as { class?: string }).class });
    });

    expect(marks).toHaveLength(1);
    expect(marks[0]).toEqual({
      from: 3,
      to: 6,
      className: "cm-fragment-hovered-link",
    });
  });
});
