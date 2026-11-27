import type { CompilationTrace } from "../../domain/model/compilation/CompilationTrace";
import { validateCompilationTrace } from "../../domain/services/TraceValidator";
import { CompilationTraceApiDtoSchema } from "../contract/dto/CompilationTraceApiDto";
import { CompilationTraceApiMapper } from "../contract/mapper/CompilationTraceApiMapper";

/**
 * Service responsible for serializing and deserializing CompilationTraces.
 * Orchestrates JSON parsing, Zod DTO schema validation, domain mapping, and invariant enforcement.
 */
export const CompilationTraceSerializer = {
  /**
   * Serializes a domain CompilationTrace into a formatted JSON string.
   */
  serialize(trace: CompilationTrace): string {
    const traceDto = CompilationTraceApiMapper.toApiDto(trace);
    return JSON.stringify(traceDto, null, 2);
  },

  /**
   * Deserializes and validates a JSON string into a domain CompilationTrace.
   * 1. Validates JSON syntax.
   * 2. Validates schema contract and types using Zod.
   * 3. Maps validated DTO tree to domain objects (restoring Sets).
   * 4. Enforces metamodel invariants using validateCompilationTrace.
   */
  deserialize(jsonContent: string): CompilationTrace {
    let parsedPayload: unknown;

    try {
      parsedPayload = JSON.parse(jsonContent);
    } catch (syntaxError) {
      throw new Error(`Invalid JSON syntax: ${(syntaxError as Error).message}`, {
        cause: syntaxError,
      });
    }

    const parseResult = CompilationTraceApiDtoSchema.safeParse(parsedPayload);
    if (!parseResult.success) {
      const formattedErrors = parseResult.error.issues
        .map((issue) => {
          const path = issue.path.length > 0 ? issue.path.join(".") : "root";
          return `[${path}]: ${issue.message}`;
        })
        .join("; ");
      throw new Error(`Invalid CompilationTrace format: ${formattedErrors}`);
    }

    const domainTrace = CompilationTraceApiMapper.toDomain(parseResult.data);
    validateCompilationTrace(domainTrace);

    return domainTrace;
  },
};

/**
 * Convenience function for serializing a domain trace to JSON string.
 */
export function serializeCompilationTrace(trace: CompilationTrace): string {
  return CompilationTraceSerializer.serialize(trace);
}

/**
 * Convenience function for deserializing a JSON string to a validated domain trace.
 */
export function deserializeCompilationTrace(jsonContent: string): CompilationTrace {
  return CompilationTraceSerializer.deserialize(jsonContent);
}
