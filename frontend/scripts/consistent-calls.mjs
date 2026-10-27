import ts from "typescript";

/** Expand short sibling calls when Oxfmt has expanded a call to the same function. */
export function consistentCalls(source, fileName, indentWidth = 2) {
  const file = ts.createSourceFile(fileName, source, ts.ScriptTarget.Latest, true);
  const edits = [];
  const newline = source.includes("\r\n") ? "\r\n" : "\n";

  function withoutComma(text) {
    // Scan the separator so commas inside comments are never interpreted as syntax.
    const scanner = ts.createScanner(
      ts.ScriptTarget.Latest,
      true,
      ts.LanguageVariant.Standard,
      text,
    );
    if (scanner.scan() === ts.SyntaxKind.CommaToken) {
      const start = scanner.getTokenPos();
      return (text.slice(0, start) + text.slice(scanner.getTextPos())).trim();
    }
    return text.trim();
  }

  function isIgnored(node) {
    const trivia = source.slice(node.pos, node.getStart(file));
    return /\/\/\s*(?:oxfmt|prettier)-ignore\b/.test(trivia);
  }

  function visit(node) {
    // Match Oxfmt's escape hatch so an ignored container also protects its children.
    if (isIgnored(node)) {
      return;
    }

    let values;
    if (ts.isArrayLiteralExpression(node)) {
      values = node.elements;
    } else if (ts.isObjectLiteralExpression(node)) {
      values = node.properties
        .filter((property) => ts.isPropertyAssignment(property) && !isIgnored(property))
        .map((property) => property.initializer);
    }

    if (values) {
      const groups = new Map();
      for (const value of values) {
        if (!ts.isCallExpression(value) || value.arguments.length === 0 || isIgnored(value)) {
          continue;
        }
        const key = value.expression.getText(file);
        const calls = groups.get(key) ?? [];
        calls.push(value);
        groups.set(key, calls);
      }

      for (const calls of groups.values()) {
        if (!calls.some((call) => /[\r\n]/.test(call.getText(file)))) {
          continue;
        }
        for (const call of calls) {
          if (/[\r\n]/.test(call.getText(file))) {
            continue;
          }
          const lineStart = source.lastIndexOf("\n", call.getStart(file) - 1) + 1;
          const indent = source.slice(lineStart).match(/^[\t ]*/)[0];
          const argumentIndent = indent + " ".repeat(indentWidth);
          const open = call
            .getChildren(file)
            .find((child) => child.kind === ts.SyntaxKind.OpenParenToken);
          const close = call
            .getChildren(file)
            .find((child) => child.kind === ts.SyntaxKind.CloseParenToken);
          const args = call.arguments.map((argument, index) => {
            const next = call.arguments[index + 1];
            const comment = next ? withoutComma(source.slice(argument.end, next.pos)) : "";
            return (
              argumentIndent +
              source.slice(argument.pos, argument.end).trim() +
              (comment ? " " + comment : "")
            );
          });
          const last = call.arguments.at(-1);
          // Keep trailing comments because a trailing comma is unnecessary after a spread.
          const suffix = withoutComma(source.slice(last.end, close.getStart(file)));
          const comma = ts.isSpreadElement(last) ? "" : ",";
          const replacement =
            newline +
            args.join("," + newline) +
            comma +
            (suffix ? " " + suffix : "") +
            newline +
            indent;
          edits.push({
            start: open.end,
            end: close.getStart(file),
            replacement,
          });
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
