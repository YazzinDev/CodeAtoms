import { VM_HACK_PATTERNS } from "../../application/model/VmHackMapping";
import type { MappingDrafts } from "../../application/model/MappingDraft";

/** Exports all nonempty drafts without requiring valid or complete Hack templates. */
export function serializeMappingDrafts(mappingDrafts: MappingDrafts): string {
  const mappings = VM_HACK_PATTERNS.flatMap((vmPattern) => {
    const hackText = mappingDrafts[vmPattern] ?? "";
    return hackText.length > 0 ? [{ vm: vmPattern, hack: hackText.split("\n") }] : [];
  });
  return JSON.stringify({ mappings }, null, 2) + "\n";
}

/** Matches imported operand names to the editor's supported VM patterns. */
function normalizeImportedMapping(
  vmPattern: string,
  hackLines: readonly string[],
): [string, string] {
  // Replace parameter names with {} while keeping their positions for comparison.
  // For example, "call {name} {count}" becomes "call {} {}", so a missing parameter does not match.
  const importedTokens = vmPattern.trim().split(/\s+/);
  const normalizedPattern = importedTokens
    .map((token) => (/^\{[A-Za-z][A-Za-z0-9]*\}$/.test(token) ? "{}" : token))
    .join(" ");
  const supportedPattern = VM_HACK_PATTERNS.find(
    (candidatePattern) =>
      candidatePattern.replace(/\{[A-Za-z][A-Za-z0-9]*\}/g, "{}") === normalizedPattern,
  );
  // Unknown variants cannot be edited or compiled by this application.
  if (!supportedPattern) {
    throw new Error(`Unknown VM pattern: ${vmPattern}`);
  }

  // Rename the imported Hack placeholders to match the editor's VM pattern.
  const operandNames = new Map<string, string>();
  supportedPattern.split(" ").forEach((supportedToken, tokenIndex) => {
    // Only placeholders such as {value} need a replacement name.
    if (!supportedToken.startsWith("{")) {
      return;
    }
    const importedToken = importedTokens[tokenIndex];
    // The compiler supplies {class}, and repeated parameters are ambiguous.
    if (importedToken === "{class}" || operandNames.has(importedToken)) {
      throw new Error(`Invalid VM parameters: ${vmPattern}`);
    }
    operandNames.set(importedToken, supportedToken);
  });
  const normalizedLines = hackLines.map((hackLine) =>
    hackLine.replace(
      /\{[A-Za-z][A-Za-z0-9]*\}/g,
      (placeholder) => operandNames.get(placeholder) ?? placeholder,
    ),
  );
  return [supportedPattern, normalizedLines.join("\n")];
}

/** Rejects malformed or duplicate entries before returning any imported drafts. */
export function parseMappingDrafts(fileText: string): MappingDrafts {
  // Read the file before accepting any of its mappings.
  let fileContent: unknown;
  try {
    fileContent = JSON.parse(fileText);
  } catch {
    throw new Error("The selected file is not valid JSON.");
  }
  // The file must contain a mappings array, even if it is empty.
  if (
    typeof fileContent !== "object" ||
    fileContent === null ||
    !("mappings" in fileContent) ||
    !Array.isArray(fileContent.mappings)
  ) {
    throw new Error("Expected a mappings array.");
  }
  // Check each mapping before adding it to the imported drafts.
  const importedDrafts: Record<string, string> = {};
  for (const mappingEntry of fileContent.mappings) {
    // Each mapping needs a VM pattern and an array of Hack lines.
    if (
      typeof mappingEntry !== "object" ||
      mappingEntry === null ||
      typeof mappingEntry.vm !== "string" ||
      !Array.isArray(mappingEntry.hack) ||
      !mappingEntry.hack.every((hackLine: unknown) => typeof hackLine === "string")
    ) {
      throw new Error("Each mapping needs a VM pattern and an array of Hack lines.");
    }
    const [vmPattern, hackText] = normalizeImportedMapping(mappingEntry.vm, mappingEntry.hack);
    // Two entries for the same command would overwrite each other.
    if (Object.hasOwn(importedDrafts, vmPattern)) {
      throw new Error(`Duplicate VM pattern: ${vmPattern}`);
    }
    importedDrafts[vmPattern] = hackText;
  }
  return importedDrafts;
}
