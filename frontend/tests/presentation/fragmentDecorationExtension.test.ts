import { EditorState } from "@codemirror/state";
import { EditorView } from "@codemirror/view";
import { describe, expect, it } from "vitest";
import { fragmentDecorationExtension } from "../../src/presentation/codemirror/fragmentDecorationExtension";

describe("Fragment text decorations", () => {
  it("marks only the selected fragment and keeps its inclusive end", () => {
    const content = {
      text: "return 2 + 3;",
      fragmentMappings: [
        { fragmentId: "changed", ranges: [{ startOffset: 7, endOffset: 11 }] },
        { fragmentId: "other", ranges: [{ startOffset: 7, endOffset: 7 }] },
      ],
    };
    const state = EditorState.create({
      doc: content.text,
      extensions: [
        fragmentDecorationExtension(content, {
          fragmentIds: new Set(["changed"]),
          className: "marked",
        }),
      ],
    });
    const decorations = state.facet(EditorView.decorations)[0];
    if (typeof decorations === "function") {
      throw new Error("Expected static optimization decorations");
    }
    const ranges: Array<[number, number, string]> = [];
    decorations.between(0, content.text.length, (from, to, decoration) => {
      ranges.push([from, to, decoration.spec.class]);
    });
    expect(ranges).toEqual([[7, 12, "marked"]]);
  });

  it("does not mark an empty removal target", () => {
    const content = { text: "return 0;", fragmentMappings: [] };
    const state = EditorState.create({
      doc: content.text,
      extensions: [
        fragmentDecorationExtension(content, { fragmentIds: new Set(), className: "marked" }),
      ],
    });
    const decorations = state.facet(EditorView.decorations)[0];
    if (typeof decorations === "function") {
      throw new Error("Expected static optimization decorations");
    }
    expect(decorations.size).toBe(0);
  });
});
