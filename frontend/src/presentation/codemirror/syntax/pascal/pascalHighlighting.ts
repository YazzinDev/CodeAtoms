import { styleTags, tags } from "@lezer/highlight";

export const pascalHighlighting = styleTags({
  "program var begin end function procedure if then else while do writeln": tags.keyword,
  "integer double boolean string": tags.typeName,
  "ProgramName! VariableName!": tags.variableName,
  "SubroutineName!": tags.function(tags.variableName),
  "BooleanLiteral!": tags.atom,
  "ComparisonOperator! AdditiveOperator! MultiplicativeOperator! UnaryOperator! := =":
    tags.operator,
  Number: tags.number,
  Identifier: tags.variableName,
  String: tags.string,
  "LineComment BraceComment ParenthesizedComment": tags.comment,
  "( )": tags.paren,
  ". , ; :": tags.punctuation,
});
