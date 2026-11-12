import type { Extension } from "@codemirror/state";
import { jackSyntaxExtension } from "./jack/jackSyntaxExtension";
import { vmSyntaxExtension } from "./vm/vmSyntaxExtension";
import { hackSyntaxExtension } from "./hack/hackSyntaxExtension";
import { pascalSyntaxExtension } from "./pascal/pascalSyntaxExtension";
import { jasminSyntaxExtension } from "./jasmin/jasminSyntaxExtension";
import { syntaxHighlightExtension } from "./syntaxHighlightExtension";

/** Provides the representation's grammar and the shared code palette. */
export function representationSyntaxExtension(
  syntax: string | undefined,
  sourceText: string,
): Extension {
  switch (syntax) {
    case "jack":
      return [jackSyntaxExtension, syntaxHighlightExtension];
    case "vm":
      return [vmSyntaxExtension, syntaxHighlightExtension];
    case "hack":
      return [hackSyntaxExtension(sourceText), syntaxHighlightExtension];
    case "pascal":
      return [pascalSyntaxExtension, syntaxHighlightExtension];
    case "jasmin":
      return [jasminSyntaxExtension, syntaxHighlightExtension];
    default:
      return [];
  }
}
