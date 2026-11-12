import { styleTags, tags } from "@lezer/highlight";

export const jasminHighlighting = styleTags({
  DirectiveName: tags.keyword,
  "Opcode!": tags.keyword,
  ReferenceType: tags.typeName,
  "LabelDeclaration/Symbol": tags.labelName,
  Symbol: tags.variableName,
  Number: tags.number,
  String: tags.string,
  Comment: tags.comment,
  "( )": tags.paren,
  ": [ ] < >": tags.punctuation,
});
