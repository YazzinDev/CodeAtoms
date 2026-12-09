import { styleTags, tags } from "@lezer/highlight";

// Grammar nodes receive Lezer's predefined tags. A trailing ! includes the node's children.
// special and standard refine variableName for registers and predefined addresses respectively.
// prettier-ignore
export const hackHighlighting = styleTags({
  Register:                                       tags.special(tags.variableName),
  Jump:                                           tags.controlKeyword,
  "AddressInstruction/Symbol":                    tags.variableName,
  "AddressInstruction/BuiltinAddress":            tags.standard(tags.variableName),
  "AddressInstruction/LabelReference LabelName!": tags.labelName,
  Integer:                                        tags.number,
  LineComment:                                    tags.comment,
  '@ = ; + - "!" & |':                            tags.operator,
  "( )":                                          tags.paren,
});
