import ts from "typescript";

/** Keep computed accesses attached to their receiver and break at the following dot. */
export function memberChains(source, fileName) {
  const file = ts.createSourceFile(fileName, source, ts.ScriptTarget.Latest, true);
  const edits = [];
  const newline = source.includes("\r\n") ? "\r\n" : "\n";

  function visit(node) {
    const trivia = source.slice(node.pos, node.getStart(file));
    if (/\/\/\s*(?:oxfmt|prettier)-ignore\b/.test(trivia)) {
      return;
    }
    if (ts.isPropertyAccessExpression(node) && ts.isElementAccessExpression(node.expression)) {
      const access = node.expression;
      const bracket = access
        .getChildren(file)
        .find((child) => child.kind === ts.SyntaxKind.OpenBracketToken);
      const dot = node.getChildren(file).find((child) => child.kind === ts.SyntaxKind.DotToken);
      if (bracket && dot) {
        const beforeBracket = source.slice(access.expression.end, bracket.getStart(file));
        const beforeDot = source.slice(access.end, dot.getStart(file));
        // Move whitespace only so comments and optional chains retain their original layout.
        if (
          /^[\t \r\n]+$/.test(beforeBracket) &&
          /[\r\n]/.test(beforeBracket) &&
          /^[\t ]*$/.test(beforeDot)
        ) {
          const lineStart = source.lastIndexOf("\n", bracket.getStart(file) - 1) + 1;
          const indent = source.slice(lineStart, bracket.getStart(file));
          if (/^[\t ]*$/.test(indent)) {
            edits.push({
              start: access.expression.end,
              end: bracket.getStart(file),
              replacement: "",
            });
            edits.push({
              start: access.end,
              end: dot.getStart(file),
              replacement: newline + indent,
            });
          }
        }
      }
    }
    ts.forEachChild(node, visit);
  }

  visit(file);
  for (const edit of edits.sort((a, b) => b.start - a.start)) {
    source = source.slice(0, edit.start) + edit.replacement + source.slice(edit.end);
  }
  return source;
}
