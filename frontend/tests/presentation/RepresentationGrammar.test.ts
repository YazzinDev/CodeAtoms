import { globSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { parser as jackParser } from "../../src/presentation/codemirror/syntax/jack/jack.grammar";
import { parser as vmParser } from "../../src/presentation/codemirror/syntax/vm/vm.grammar";
import { parser as hackParser } from "../../src/presentation/codemirror/syntax/hack/hack.grammar";
import { deserializeCompilationTrace } from "../../src/infrastructure/serialization/CompilationTraceSerializer";
import { Stage } from "../../src/domain/model/representation/Stage";

const backendFixtures = fileURLToPath(
  new URL("../../../backend/src/test/resources/", import.meta.url),
);
const traceFixtures = fileURLToPath(new URL("../fixtures/live-compilation/", import.meta.url));
const jackPrograms = globSync("nand2tetris-project11/**/*.jack", { cwd: backendFixtures });
const vmPrograms = globSync("**/*.expected.vm", { cwd: backendFixtures });
const traceResponses = globSync("**/response.json", { cwd: traceFixtures });

describe("Representation grammars", () => {
  it.each(jackPrograms)("parses the official JACK program %s", (programPath) => {
    const sourceText = readFileSync(`${backendFixtures}/${programPath}`, "utf8");
    expect(() => jackParser.configure({ strict: true }).parse(sourceText)).not.toThrow();
  });

  it.each(vmPrograms)("parses compiler VM output %s", (programPath) => {
    const sourceText = readFileSync(`${backendFixtures}/${programPath}`, "utf8");
    expect(() => vmParser.configure({ strict: true }).parse(sourceText)).not.toThrow();
  });

  it.each(traceResponses)("parses text representations in %s", (responsePath) => {
    const response = JSON.parse(readFileSync(`${traceFixtures}/${responsePath}`, "utf8"));
    const trace = deserializeCompilationTrace(JSON.stringify(response.trace));
    for (const representation of trace.representations) {
      if (!("text" in representation.content) || representation.stage === Stage.BINARY) {
        continue;
      }
      const parser =
        representation.stage === Stage.HACK
          ? hackParser
          : representation.stage === Stage.VM
            ? vmParser
            : jackParser;
      const sourceText = representation.content.text;
      expect(
        () => parser.configure({ strict: true }).parse(sourceText),
        representation.id,
      ).not.toThrow();
    }
  });

  it("handles JACK comment endings and division independently", () => {
    const sourceText = "class Main { /** comment **/ function int value() { return 8 / 2; } }";
    expect(() => jackParser.configure({ strict: true }).parse(sourceText)).not.toThrow();
  });
});
