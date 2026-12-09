// @vitest-environment jsdom
import { EditorSelection, EditorState, StateEffect } from "@codemirror/state";
import { EditorView } from "@codemirror/view";
import { describe, expect, it } from "vitest";
import { preventTextSelectionExtension } from "../../../../src/presentation/codemirror/interaction/preventTextSelectionExtension";

describe("preventTextSelectionExtension", () => {
  it("focuses the viewport without moving the text cursor on a mouse press", () => {
    const editor = new EditorView({
      state: EditorState.create({
        doc: "example",
        extensions: [
          EditorView.editorAttributes.of({ tabindex: "0" }),
          preventTextSelectionExtension,
        ],
      }),
      parent: document.body,
    });
    const mousePress = new MouseEvent("mousedown", { bubbles: true, cancelable: true, button: 0 });
    const fragmentClick = new MouseEvent("click", { bubbles: true, cancelable: true, button: 0 });
    let clickReceived = false;
    editor.contentDOM.addEventListener("click", () => {
      clickReceived = true;
    });

    editor.contentDOM.dispatchEvent(mousePress);
    editor.contentDOM.dispatchEvent(fragmentClick);

    expect(mousePress.defaultPrevented).toBe(true);
    expect(document.activeElement).toBe(editor.scrollDOM);
    expect(editor.state.selection.main.head).toBe(0);
    expect(clickReceived).toBe(true);
    editor.destroy();
  });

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
