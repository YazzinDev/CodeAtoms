import { LanguageSupport, LRLanguage } from "@codemirror/language";
import { parser } from "./vm.grammar";
import { vmHighlighting } from "./vmHighlighting";

const vmLanguage = LRLanguage.define({
  parser: parser.configure({ props: [vmHighlighting] }),
});

export const vmSyntaxExtension = new LanguageSupport(vmLanguage);
