import type { Extension } from "@codemirror/state";
import { Stage } from "../../../domain/model/representation/Stage";
import { jackSyntaxExtension } from "./jack/jackSyntaxExtension";
import { vmSyntaxExtension } from "./vm/vmSyntaxExtension";
import { hackSyntaxExtension } from "./hack/hackSyntaxExtension";
import { syntaxHighlightExtension } from "./syntaxHighlightExtension";

/** Provides the representation's grammar and the shared code palette. */
export function representationSyntaxExtension(stage: Stage, sourceText: string): Extension {
  switch (stage) {
    case Stage.JACK:
    case Stage.OPTIMIZED_JACK:
      return [jackSyntaxExtension, syntaxHighlightExtension];
    case Stage.VM:
      return [vmSyntaxExtension, syntaxHighlightExtension];
    case Stage.HACK:
      return [hackSyntaxExtension(sourceText), syntaxHighlightExtension];
    default:
      return [];
  }
}
