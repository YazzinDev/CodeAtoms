import { readFileSync, readdirSync } from "node:fs";
import { dirname, join, relative, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";
import ts from "typescript";
import { expect, it } from "vitest";

const sourceRoot = fileURLToPath(new URL("../src/", import.meta.url));
const allowedLayers: Record<string, readonly string[]> = {
  domain: ["domain"],
  application: ["application", "domain"],
  infrastructure: ["infrastructure", "application", "domain"],
  presentation: ["presentation", "application", "domain"],
};
const infrastructureApis = new Set([
  "localStorage",
  "sessionStorage",
  "indexedDB",
  "fetch",
  "XMLHttpRequest",
  "WebSocket",
  "Worker",
]);

/** Resolve the module expression for value imports, type imports and re-exports. */
function importedModule(node: ts.Node): ts.Expression | undefined {
  if (ts.isImportDeclaration(node) || ts.isExportDeclaration(node)) {
    return node.moduleSpecifier;
  }
  if (ts.isImportTypeNode(node) && ts.isLiteralTypeNode(node.argument)) {
    return node.argument.literal;
  }
  if (ts.isExternalModuleReference(node)) {
    return node.expression;
  }
  if (!ts.isCallExpression(node)) {
    return undefined;
  }

  const callee = node.expression;
  if (
    callee.kind === ts.SyntaxKind.ImportKeyword ||
    (ts.isIdentifier(callee) && callee.text === "require")
  ) {
    return node.arguments[0];
  }
  return undefined;
}

function checkSource(file: string): string[] {
  const layer = file === "main.tsx" ? "main" : file.split(sep)[0];
  const allowed = allowedLayers[layer];
  if (layer !== "main" && !allowed) {
    return [file + " must belong to an application layer"];
  }

  const path = join(sourceRoot, file);
  const source = ts.createSourceFile(
    path,
    readFileSync(path, "utf8"),
    ts.ScriptTarget.Latest,
    true,
  );
  const violations: string[] = [];

  function report(node: ts.Node, dependency: string): void {
    const { line } = source.getLineAndCharacterOfPosition(node.getStart(source));
    violations.push(file + ":" + (line + 1) + " depends on " + dependency);
  }

  function checkImport(node: ts.Expression): void {
    if (!ts.isStringLiteralLike(node)) {
      return;
    }
    const name = node.text;
    if (name.startsWith(".") || name.startsWith("/src/")) {
      const target = name.startsWith("/src/")
        ? join(sourceRoot, name.slice(5))
        : resolve(dirname(path), name);
      const targetLayer = relative(sourceRoot, target).split(sep)[0];
      if (layer !== "main" && !allowed.includes(targetLayer)) {
        report(node, name);
      }
    } else if (layer !== "infrastructure" && (name === "idb" || name.startsWith("idb/"))) {
      report(node, name);
    }
  }

  function visit(node: ts.Node): void {
    const module = importedModule(node);
    if (module) {
      checkImport(module);
    }

    // Include direct references, window.fetch and window["fetch"].
    if (
      layer !== "infrastructure" &&
      (ts.isIdentifier(node) ||
        (ts.isStringLiteralLike(node) && ts.isElementAccessExpression(node.parent))) &&
      infrastructureApis.has(node.text)
    ) {
      report(node, node.text);
    }
    ts.forEachChild(node, visit);
  }

  visit(source);
  return violations;
}

it("keeps imports inside layer boundaries and browser storage and transport in infrastructure", () => {
  const files = readdirSync(sourceRoot, { recursive: true, encoding: "utf8" }).filter((file) =>
    /\.[jt]sx?$/.test(file),
  );
  expect(files.flatMap(checkSource)).toEqual([]);
});
