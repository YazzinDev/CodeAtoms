import { EditorSelection, EditorState, StateEffect } from "@codemirror/state";
import { describe, expect, it } from "vitest";
import { preventTextSelectionExtension } from "../../../../src/presentation/codemirror/interaction/preventTextSelectionExtension";

describe("preventTextSelectionExtension", () => {
  it("collapses text selections while preserving other transaction effects", () => {
    // Arrange
    const effect = StateEffect.define<string>();
    const editorState = EditorState.create({
      doc: "example",
      extensions: [preventTextSelectionExtension],
    });

    // Act
    const transaction = editorState.update({
      selection: EditorSelection.range(1, 5),
      effects: effect.of("highlight"),
    });

    // Assert
    expect(transaction.state.selection.main.empty).toBe(true);
    expect(transaction.state.selection.main.head).toBe(5);
    expect(transaction.effects).toHaveLength(1);
    expect(transaction.effects[0].value).toBe("highlight");
  });
});
