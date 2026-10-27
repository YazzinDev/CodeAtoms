import { EditorSelection, EditorState, StateEffect } from "@codemirror/state";
import { describe, expect, it } from "vitest";
import { preventTextSelection } from "../../src/presentation/codemirror/preventTextSelection";

describe("preventTextSelection", () => {
  it("collapses text selections while preserving other transaction effects", () => {
    const effect = StateEffect.define<string>();
    const editorState = EditorState.create({ doc: "example", extensions: [preventTextSelection] });
    const transaction = editorState.update({
      selection: EditorSelection.range(1, 5),
      effects: effect.of("highlight"),
    });

    expect(transaction.state.selection.main.empty).toBe(true);
    expect(transaction.state.selection.main.head).toBe(5);
    expect(transaction.effects).toHaveLength(1);
    expect(transaction.effects[0].value).toBe("highlight");
  });
});
