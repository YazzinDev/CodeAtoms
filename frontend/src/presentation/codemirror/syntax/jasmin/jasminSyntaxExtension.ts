import { LRLanguage } from "@codemirror/language";
import { parser } from "./jasmin.grammar";
import { jasminHighlighting } from "./jasminHighlighting";

export const jasminSyntaxExtension = LRLanguage.define({
  parser: parser.configure({ props: [jasminHighlighting] }),
});
