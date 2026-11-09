import type { Extension } from "@codemirror/state";
import { JackStage } from "../../../domain/model/representation/JackStage";
import { jackSyntaxExtension } from "./jack/jackSyntaxExtension";
import { vmSyntaxExtension } from "./vm/vmSyntaxExtension";
import { hackSyntaxExtension } from "./hack/hackSyntaxExtension";
import { syntaxHighlightExtension } from "./syntaxHighlightExtension";

/** Provides the representation's grammar and the shared code palette. */
export function representationSyntaxExtension(stage: string, sourceText: string): Extension {
  switch (stage) {
    case JackStage.JACK:
    case JackStage.OPTIMIZED_JACK:
      return [jackSyntaxExtension, syntaxHighlightExtension];
    case JackStage.VM:
      return [vmSyntaxExtension, syntaxHighlightExtension];
    case JackStage.HACK:
      return [hackSyntaxExtension(sourceText), syntaxHighlightExtension];
    default:
      return [];
  }
}
