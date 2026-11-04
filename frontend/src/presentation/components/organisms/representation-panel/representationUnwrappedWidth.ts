import type { RepresentationContent } from "../../../../domain/model/representation/content/RepresentationContent";
import type { TreeNode } from "../../../../domain/model/representation/content/TreeNode";

/**
 * Returns the panel width needed to show code without comments or complete AST labels.
 * Includes line numbers, tree indentation and the spacing configured in RepresentationPanel.css.
 */
export function representationUnwrappedWidth(content: RepresentationContent): string {
  if ("text" in content) {
    return textUnwrappedWidth(content.text);
  }
  return treeUnwrappedWidth(content.roots);
}

/** Includes line numbers, editor padding and scrollbar space beside the longest code line. */
function textUnwrappedWidth(sourceText: string): string {
  const sourceLines = maskComments(sourceText).split(/\r\n?|\n/);
  let longestCodeLineWidthInCharacters = 0;
  for (const sourceLine of sourceLines) {
    let codeLineWidthInCharacters = 0;
    for (const character of sourceLine.trimEnd()) {
      // CodeMirror advances tabs to the next four-column stop.
      codeLineWidthInCharacters += character === "\t" ? 4 - (codeLineWidthInCharacters % 4) : 1;
    }
    longestCodeLineWidthInCharacters = Math.max(
      longestCodeLineWidthInCharacters,
      codeLineWidthInCharacters,
    );
  }
  const lastLineNumber = sourceLines.length;
  const minimumLineNumberDigits = 2;
  const lineNumberGutterDigitCount = Math.max(
    minimumLineNumberDigits,
    String(lastLineNumber).length,
  );
  const codeLineWidth = `${longestCodeLineWidthInCharacters}ch`;
  const lineNumberGutterWidth = `${lineNumberGutterDigitCount}ch`;
  return `calc(${codeLineWidth} + ${lineNumberGutterWidth} + var(--text-panel-extra-width))`;
}

/** Keeps code positions and line numbers intact while excluding comments from width measurements. */
function maskComments(sourceText: string): string {
  // Match strings first so comment markers inside them remain part of the code.
  return sourceText.replace(/"[^"\r\n]*"|\/\/[^\r\n]*|\/\*[\s\S]*?(?:\*\/|$)/g, (token) => {
    if (token.startsWith('"')) {
      return token;
    }
    return token.replace(/[^\r\n\t]/g, " ");
  });
}

/** Includes nesting guides, icons and label padding for every AST row. */
function treeUnwrappedWidth(roots: readonly TreeNode[]): string {
  const pendingNodes = roots.map((node) => ({ node, depth: 0 }));
  const longestLabelByDepth = new Map<number, number>();
  while (pendingNodes.length > 0) {
    const { node, depth } = pendingNodes.pop()!;
    longestLabelByDepth.set(
      depth,
      Math.max(longestLabelByDepth.get(depth) ?? 0, Array.from(node.label).length),
    );
    for (const child of node.children) {
      pendingNodes.push({ node: child, depth: depth + 1 });
    }
  }
  const rowWidths = Array.from(longestLabelByDepth, ([depth, labelColumns]) => {
    // Use the same indentation sizes as the rendered tree guides.
    const indentationWidth =
      depth === 0 ? "var(--tree-root-indent-width)" : `${depth} * var(--tree-indent-width)`;
    return `calc(${labelColumns}ch + ${indentationWidth} + var(--tree-panel-extra-width))`;
  });
  return rowWidths.length === 0 ? "0ch" : `max(${rowWidths.join(", ")})`;
}
