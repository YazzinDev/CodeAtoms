import { HighlightStyle, syntaxHighlighting } from "@codemirror/language";
import { tags } from "@lezer/highlight";

// tags comes from @lezer/highlight. Language mappings assign these predefined categories to syntax nodes.
// HighlightStyle gives the categories colors from code-theme.css, shared with the AST icons.
// function(variableName) is the same function-name category used in the JACK and VM mappings.
export const syntaxHighlightExtension = syntaxHighlighting(
  HighlightStyle.define([
    { tag: tags.keyword, color: "var(--syntax-keyword)", fontWeight: "600" },
    { tag: tags.controlKeyword, color: "var(--syntax-keyword)", fontWeight: "400" },
    { tag: tags.namespace, color: "var(--syntax-segment)" },
    { tag: tags.typeName, color: "var(--syntax-type)" },
    { tag: tags.function(tags.variableName), color: "var(--syntax-function)" },
    { tag: tags.variableName, color: "var(--syntax-variable)" },
    { tag: tags.labelName, color: "var(--syntax-label)" },
    { tag: tags.special(tags.variableName), color: "var(--syntax-register)" },
    { tag: tags.standard(tags.variableName), color: "var(--syntax-builtin)" },
    { tag: tags.atom, color: "var(--syntax-constant)" },
    { tag: tags.number, color: "var(--syntax-number)" },
    { tag: tags.string, color: "var(--syntax-string)" },
    { tag: tags.comment, color: "var(--syntax-comment)", fontStyle: "italic" },
    { tag: tags.operator, color: "var(--syntax-neutral)" },
  ]),
);
