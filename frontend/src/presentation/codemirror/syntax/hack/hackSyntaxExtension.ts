import { LanguageSupport, LRLanguage } from "@codemirror/language";
import { parser } from "./hack.grammar";
import { BuiltinAddress, LabelReference } from "./hack.grammar.terms";
import { hackHighlighting } from "./hackHighlighting";
import { isBuiltinHackAddress, retainHackSymbol } from "./hackSymbols";

/** Provides Hack syntax colors by distinguishing predefined symbols, declared labels and variables. */
export function hackSyntaxExtension(sourceText: string): LanguageSupport {
  const labelNames = new Set<string>();
  parser.parse(sourceText).iterate({
    enter(syntaxNode) {
      // LabelName identifies declarations such as (LOOP). Collect the entire document
      // so @LOOP is recognized even when its declaration appears further down.
      if (syntaxNode.name === "LabelName") {
        labelNames.add(sourceText.slice(syntaxNode.from, syntaxNode.to));
      }
    },
  });
  const hackLanguage = LRLanguage.define({
    parser: parser.configure({
      props: [hackHighlighting],
      // A specializer assigns a more specific syntax category to an already recognized Symbol.
      // It returns BuiltinAddress or LabelReference, or -1 to keep Symbol. The source text is unchanged.
      specializers: [
        {
          // hack.grammar registers retainHackSymbol, which leaves all names as Symbol in the base parser.
          // from identifies that exact function in the generated parser, not an input token category.
          // to supplies its replacement, which also has access to this document's labelNames.
          from: retainHackSymbol,
          to: (symbolName: string): number => {
            // BuiltinAddress identifies predefined symbols such as SP, LabelReference identifies declared labels.
            // -1 means no specialization, so the parser keeps Symbol for variable coloring.
            // The checks return booleans, but this function returns numeric category IDs.
            return isBuiltinHackAddress(symbolName)
              ? BuiltinAddress
              : labelNames.has(symbolName)
                ? LabelReference
                : -1;
          },
        },
      ],
    }),
  });
  return new LanguageSupport(hackLanguage);
}
