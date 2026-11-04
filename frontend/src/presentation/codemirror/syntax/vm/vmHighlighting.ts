import { styleTags, tags } from "@lezer/highlight";

// Grammar nodes receive Lezer's predefined tags. A trailing ! includes the node's children.
// function(variableName) identifies a function's name, while the call/function commands are keywords.
// prettier-ignore
export const vmHighlighting = styleTags({
  "MemoryOperation! ArithmeticCommand! BranchOperation! FunctionOperation! ReturnCommand!":
                   tags.keyword,
  "Segment!":      tags.namespace,
  "FunctionName!": tags.function(tags.variableName),
  "LabelName!":    tags.labelName,
  Integer:         tags.number,
  LineComment:     tags.comment,
});
