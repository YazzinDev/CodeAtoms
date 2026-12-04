import { EditorState, type Transaction } from "@codemirror/state";
import { EditorView } from "@codemirror/view";

// Text selections would obscure the highlights that show related compiler fragments.
export const preventTextSelectionExtension = [
  EditorState.transactionFilter.of((transaction: Transaction) => {
    if (transaction.newSelection.ranges.every((selectionRange) => selectionRange.empty)) {
      return transaction;
    }

    return [transaction, { selection: { anchor: transaction.newSelection.main.head } }];
  }),
  EditorView.domEventHandlers({
    mousedown(event, view) {
      if (event.button !== 0) {
        return false;
      }
      // Pointer-triggered focus should not use the keyboard focus indicator.
      view.dom.parentElement?.classList.add("representation-editor--pointer-focused");
      view.dom.focus({ preventScroll: true });
      event.preventDefault();
      return true;
    },
  }),
];
