import type { CompilationTrace } from "../../../src/domain/model/compilation/CompilationTrace";
import type { TextContent } from "../../../src/domain/model/representation/content/TextContent";
import type { Stage } from "../../../src/domain/model/representation/Stage";

/** Returns text from the first representation at the requested compiler stage. */
export function getStageTextContent(trace: CompilationTrace, stage: Stage): TextContent {
  const stageRepresentation = trace.representations.find((candidate) => candidate.stage === stage);
  // Source and encoding checks require a text representation at this stage.
  if (!stageRepresentation || !("text" in stageRepresentation.content)) {
    throw new Error(`Expected text representation at ${stage}`);
  }
  return stageRepresentation.content;
}
