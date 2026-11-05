// @ts-check
import ts from "typescript";

/** @typedef {{ start: number, end: number, replacement: string }} CallExpansionEdit */

/**
 * Keeps matching calls in an array or object on multiple lines when one call already spans lines.
 * @param {string} sourceText
 * @param {string} fileName
 * @param {number} indentWidth
 * @returns {string}
 */
export function consistentCalls(sourceText, fileName, indentWidth = 2) {
  const parsedSource = ts.createSourceFile(fileName, sourceText, ts.ScriptTarget.Latest, true);
  const callExpansionEdits = collectCallExpansionEdits(parsedSource, indentWidth);
  return applyCallExpansionEdits(sourceText, callExpansionEdits);
}

// region Matching function calls

/**
 * Collects call expansions within each array or object while respecting ignored syntax nodes.
 * @param {ts.SourceFile} parsedSource
 * @param {number} indentWidth
 * @returns {CallExpansionEdit[]}
 */
function collectCallExpansionEdits(parsedSource, indentWidth) {
  /** @type {CallExpansionEdit[]} */
  const callExpansionEdits = [];
  const lineEnding = parsedSource.text.includes("\r\n") ? "\r\n" : "\n";

  /** @param {ts.Node} syntaxNode */
  function visitSyntaxNode(syntaxNode) {
    // An ignored array or object also protects every call inside it.
    if (hasFormatIgnoreComment(syntaxNode, parsedSource)) {
      return;
    }
    const callsByFunctionName = groupContainerCallsByFunctionName(syntaxNode, parsedSource);
    for (const matchingFunctionCalls of callsByFunctionName.values()) {
      callExpansionEdits.push(
        ...createMatchingCallEdits(matchingFunctionCalls, parsedSource, indentWidth, lineEnding),
      );
    }
    ts.forEachChild(syntaxNode, visitSyntaxNode);
  }

  visitSyntaxNode(parsedSource);
  return callExpansionEdits;
}

/**
 * Groups direct, nonempty calls by the function expression written in the source.
 * @param {ts.Node} containerNode
 * @param {ts.SourceFile} parsedSource
 * @returns {Map<string, ts.CallExpression[]>}
 */
function groupContainerCallsByFunctionName(containerNode, parsedSource) {
  /** @type {Map<string, ts.CallExpression[]>} */
  const callsByFunctionName = new Map();
  for (const candidateValue of getContainerValues(containerNode, parsedSource)) {
    // Empty calls and ignored values have no argument layout to expand.
    if (
      !ts.isCallExpression(candidateValue) ||
      candidateValue.arguments.length === 0 ||
      hasFormatIgnoreComment(candidateValue, parsedSource)
    ) {
      continue;
    }
    const functionName = candidateValue.expression.getText(parsedSource);
    const matchingFunctionCalls = callsByFunctionName.get(functionName) ?? [];
    matchingFunctionCalls.push(candidateValue);
    callsByFunctionName.set(functionName, matchingFunctionCalls);
  }
  return callsByFunctionName;
}

/**
 * Returns array elements or object property values that share one formatting group.
 * @param {ts.Node} containerNode
 * @param {ts.SourceFile} parsedSource
 * @returns {readonly ts.Expression[]}
 */
function getContainerValues(containerNode, parsedSource) {
  if (ts.isArrayLiteralExpression(containerNode)) {
    return containerNode.elements;
  }
  if (ts.isObjectLiteralExpression(containerNode)) {
    return containerNode.properties
      .filter(ts.isPropertyAssignment)
      .filter((objectProperty) => !hasFormatIgnoreComment(objectProperty, parsedSource))
      .map((objectProperty) => objectProperty.initializer);
  }
  return [];
}

/**
 * Recognizes formatter ignore comments before a syntax node.
 * @param {ts.Node} syntaxNode
 * @param {ts.SourceFile} parsedSource
 * @returns {boolean}
 */
function hasFormatIgnoreComment(syntaxNode, parsedSource) {
  const leadingComments = parsedSource.text.slice(
    syntaxNode.pos,
    syntaxNode.getStart(parsedSource),
  );
  return /\/\/\s*(?:oxfmt|prettier)-ignore\b/.test(leadingComments);
}

/**
 * Expands single-line calls only when a matching call already uses multiple lines.
 * @param {readonly ts.CallExpression[]} matchingFunctionCalls
 * @param {ts.SourceFile} parsedSource
 * @param {number} indentWidth
 * @param {string} lineEnding
 * @returns {CallExpansionEdit[]}
 */
function createMatchingCallEdits(matchingFunctionCalls, parsedSource, indentWidth, lineEnding) {
  const hasMultilineCall = matchingFunctionCalls.some((functionCall) =>
    /[\r\n]/.test(functionCall.getText(parsedSource)),
  );
  // Groups that fit on one line keep the compact layout chosen by Oxfmt.
  if (!hasMultilineCall) {
    return [];
  }
  return matchingFunctionCalls
    .filter((functionCall) => !/[\r\n]/.test(functionCall.getText(parsedSource)))
    .map((functionCall) =>
      createCallExpansionEdit(functionCall, parsedSource, indentWidth, lineEnding),
    );
}

// endregion

// region Argument formatting

/**
 * Builds an argument-list replacement while preserving the call's indentation and comments.
 * @param {ts.CallExpression} functionCall
 * @param {ts.SourceFile} parsedSource
 * @param {number} indentWidth
 * @param {string} lineEnding
 * @returns {CallExpansionEdit}
 */
function createCallExpansionEdit(functionCall, parsedSource, indentWidth, lineEnding) {
  const sourceText = parsedSource.text;
  const lineStartOffset = sourceText.lastIndexOf("\n", functionCall.getStart(parsedSource) - 1) + 1;
  const callIndent = sourceText.slice(lineStartOffset).match(/^[\t ]*/)?.[0] ?? "";
  const argumentIndent = callIndent + " ".repeat(indentWidth);
  // Argument positions start after '(' and the parsed call ends immediately after ')'.
  const argumentStartOffset = functionCall.arguments.pos;
  const argumentEndOffset = functionCall.end - 1;
  const argumentTexts = formatCallArgumentTexts(functionCall, sourceText, argumentIndent);
  const lastArgument = functionCall.arguments[functionCall.arguments.length - 1];
  const trailingComment = trimArgumentSeparator(
    sourceText.slice(lastArgument.end, argumentEndOffset),
  );
  // A spread argument cannot have a trailing comma, but its comment must remain.
  const trailingComma = ts.isSpreadElement(lastArgument) ? "" : ",";
  const replacement =
    lineEnding +
    argumentTexts.join("," + lineEnding) +
    trailingComma +
    (trailingComment ? " " + trailingComment : "") +
    lineEnding +
    callIndent;
  return {
    start: argumentStartOffset,
    end: argumentEndOffset,
    replacement,
  };
}

/**
 * Places each argument on its own line and keeps comments between arguments.
 * @param {ts.CallExpression} functionCall
 * @param {string} sourceText
 * @param {string} argumentIndent
 * @returns {string[]}
 */
function formatCallArgumentTexts(functionCall, sourceText, argumentIndent) {
  return functionCall.arguments.map((argumentNode, argumentIndex) => {
    const nextArgument = functionCall.arguments[argumentIndex + 1];
    const followingComment = nextArgument
      ? trimArgumentSeparator(sourceText.slice(argumentNode.end, nextArgument.pos))
      : "";
    return (
      argumentIndent +
      sourceText.slice(argumentNode.pos, argumentNode.end).trim() +
      (followingComment ? " " + followingComment : "")
    );
  });
}

/**
 * Removes a separator comma without treating commas inside comments as syntax.
 * @param {string} separatorText
 * @returns {string}
 */
function trimArgumentSeparator(separatorText) {
  const separatorScanner = ts.createScanner(
    ts.ScriptTarget.Latest,
    true,
    ts.LanguageVariant.Standard,
    separatorText,
  );
  if (separatorScanner.scan() === ts.SyntaxKind.CommaToken) {
    const commaStartOffset = separatorScanner.getTokenStart();
    return (
      separatorText.slice(0, commaStartOffset) + separatorText.slice(separatorScanner.getTokenEnd())
    ).trim();
  }
  return separatorText.trim();
}

// endregion

// region Applying source edits

/**
 * Applies edits from the end of the source so earlier offsets remain valid.
 * @param {string} sourceText
 * @param {CallExpansionEdit[]} callExpansionEdits
 * @returns {string}
 */
function applyCallExpansionEdits(sourceText, callExpansionEdits) {
  const editsFromLastToFirst = callExpansionEdits.sort(
    (leftEdit, rightEdit) => rightEdit.start - leftEdit.start,
  );
  for (const callEdit of editsFromLastToFirst) {
    sourceText =
      sourceText.slice(0, callEdit.start) + callEdit.replacement + sourceText.slice(callEdit.end);
  }
  return sourceText;
}

// endregion
