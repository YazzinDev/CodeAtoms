import { globSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { deserializeCompilationTrace } from "../../../src/infrastructure/serialization/CompilationTraceSerializer";
import { JackStage } from "../../../src/domain/model/representation/JackStage";

export const backendFixtures = fileURLToPath(
  new URL("../../../../backend/src/test/resources/", import.meta.url),
);
const traceFixtures = fileURLToPath(new URL("../live-compilation/", import.meta.url));
export const jackPrograms = globSync("nand2tetris-project11/**/*.jack", { cwd: backendFixtures });
export const vmPrograms = globSync("**/*.expected.vm", { cwd: backendFixtures });
const traceResponses = globSync("**/response.json", { cwd: traceFixtures });

export const traceTextRepresentations = traceResponses.flatMap((responsePath) => {
  const response = JSON.parse(readFileSync(`${traceFixtures}/${responsePath}`, "utf8"));
  const trace = deserializeCompilationTrace(JSON.stringify(response.trace));
  return trace.representations.flatMap((representation) =>
    "text" in representation.content && representation.stage !== JackStage.BINARY
      ? [
          {
            sources: [],
            responsePath,
            representationId: representation.id,
            stage: representation.stage,
            text: representation.content.text,
          },
        ]
      : [],
  );
});
