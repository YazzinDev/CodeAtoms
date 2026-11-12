import { LRLanguage } from "@codemirror/language";
import { parser } from "./pascal.grammar";
import { pascalHighlighting } from "./pascalHighlighting";

export const pascalSyntaxExtension = LRLanguage.define({
  parser: parser.configure({ props: [pascalHighlighting] }),
});
