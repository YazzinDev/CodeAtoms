import { styleTags, tags } from "@lezer/highlight";

// styleTags maps names from jack.grammar to Lezer's predefined tags, not directly to colors.
// A trailing ! applies the tag to the entire node, including its identifier children.
// function(variableName) marks an identifier as a function name. The word "function" itself is a keyword.
// prettier-ignore
export const jackHighlighting = styleTags({
  "class constructor function method field static var let do if else while return":
                                      tags.keyword,
  "int char boolean void ClassName!": tags.typeName,
  "SubroutineName!":                  tags.function(tags.variableName),
  "VariableName! Receiver!":          tags.variableName,
  "KeywordConstant!":                 tags.atom,
  IntegerConstant:                    tags.number,
  StringConstant:                     tags.string,
  "LineComment BlockComment":         tags.comment,
  "BinaryOperator! UnaryOperator! =": tags.operator,
  "( )":                              tags.paren,
  "[ ]":                              tags.squareBracket,
  "{ }":                              tags.brace,
  ". , ;":                            tags.punctuation,
});
