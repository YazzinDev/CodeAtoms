import { EditorState, type Transaction } from "@codemirror/state";

// Text selections would obscure the highlights that show related compiler fragments.
export const preventTextSelectionExtension = EditorState.transactionFilter.of(
  (transaction: Transaction) => {
    if (transaction.newSelection.ranges.every((selectionRange) => selectionRange.empty)) {
      return transaction;
    }

    return [transaction, { selection: { anchor: transaction.newSelection.main.head } }];
  },
);
