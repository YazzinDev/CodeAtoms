import type { CompilationTrace } from "../../../src/domain/model/compilation/CompilationTrace";
import type { TextContent } from "../../../src/domain/model/representation/content/TextContent";

/** Returns text from the first representation with the requested display name. */
export function getRepresentationTextContent(
  trace: CompilationTrace,
  displayName: string,
): TextContent {
  const textRepresentation = trace.representations.find(
    (candidate) => candidate.displayName === displayName,
  );
  // Source and encoding checks require text content for the named representation.
  if (!textRepresentation || !("text" in textRepresentation.content)) {
    throw new Error(`Expected text representation ${displayName}`);
  }
  return textRepresentation.content;
}
