import { LanguageSupport, LRLanguage } from "@codemirror/language";
import { parser } from "./jack.grammar";
import { jackHighlighting } from "./jackHighlighting";

const jackLanguage = LRLanguage.define({
  parser: parser.configure({ props: [jackHighlighting] }),
});

export const jackSyntaxExtension = new LanguageSupport(jackLanguage);
