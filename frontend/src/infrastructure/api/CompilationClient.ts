import type { VmHackMapping } from "../../application/model/VmHackMapping";
import type { OptimizationRule } from "../../domain/model/compilation/OptimizationStep";
import { z } from "zod";
import type { CompilationResult } from "../../application/model/CompilationResult";
import type { CompilationSource } from "../../application/model/CompilationSource";
import { TargetCompiler } from "../../application/model/TargetCompiler";
import { CompilationTraceApiDtoSchema } from "./dto/CompilationTraceApiDto";
import { TextRangeApiDtoSchema } from "./dto/RepresentationContentApiDto";
import { CompilationTraceApiMapper } from "./mapper/CompilationTraceApiMapper";
import { validateCompilationTrace } from "../../domain/services/TraceValidator";

const diagnosticSchema = z.object({
  code: z.string(),
  message: z.string(),
  phase: z.string().optional(),
  sourceFileName: z.string().optional(),
  range: TextRangeApiDtoSchema.optional(),
  line: z.number().int().positive().optional(),
  column: z.number().int().positive().optional(),
});
const successResponseSchema = z.object({
  trace: CompilationTraceApiDtoSchema,
  warnings: z.array(diagnosticSchema),
});
const diagnosticResponseSchema = z.object({
  diagnostics: z.array(diagnosticSchema).min(1),
});

/** Compiles JACK source files with the selected optimization rules. */
export async function compileJackSources(
  sources: readonly CompilationSource[],
  signal: AbortSignal,
  enabledOptimizationRules?: readonly OptimizationRule[],
  mappings?: readonly VmHackMapping[],
): Promise<CompilationResult> {
  return compileSources(
    "/api/compilations/jack",
    { sources, enabledOptimizationRules, mappings },
    signal,
  );
}

/** Sends one Pascal program through the shared response and diagnostic contract. */
export async function compilePascalSource(
  source: CompilationSource,
  signal: AbortSignal,
): Promise<CompilationResult> {
  return compileSources("/api/compilations/pascal", { source }, signal);
}

const compilerRequests: Readonly<
  Record<
    TargetCompiler,
    (
      sources: readonly CompilationSource[],
      signal: AbortSignal,
      enabledOptimizationRules: readonly OptimizationRule[],
      mappings: readonly VmHackMapping[],
    ) => Promise<CompilationResult>
  >
> = {
  [TargetCompiler.JACK]: (sources, signal, enabledOptimizationRules, mappings) =>
    compileJackSources(sources, signal, enabledOptimizationRules, mappings),
  [TargetCompiler.PASCAL]: (sources, signal) => compilePascalSource(sources[0], signal),
};

/** Routes source files to the selected compiler's request contract. */
export function compileTargetSources(
  compiler: TargetCompiler,
  sources: readonly CompilationSource[],
  signal: AbortSignal,
  enabledOptimizationRules: readonly OptimizationRule[],
  mappings: readonly VmHackMapping[],
): Promise<CompilationResult> {
  return compilerRequests[compiler](sources, signal, enabledOptimizationRules, mappings);
}

/** Validates compiler responses before allowing them to replace the displayed trace. */
async function compileSources(
  endpoint: string,
  requestBody: object,
  signal: AbortSignal,
): Promise<CompilationResult> {
  let compilationResponse: Response;
  try {
    compilationResponse = await fetch(endpoint, {
      method: "POST",
      headers: { "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify(requestBody),
      signal,
    });
  } catch (connectionError) {
    // Cancellation belongs to the caller and must not be displayed as a backend failure.
    if (signal.aborted) {
      throw connectionError;
    }
    throw new Error("Spring backend is unreachable. Check that it is running on port 8080.", {
      cause: connectionError,
    });
  }
  let responsePayload: unknown;
  try {
    responsePayload = await compilationResponse.json();
  } catch {
    throw new Error(
      `The backend returned an unreadable response (HTTP ${compilationResponse.status}).`,
    );
  }
  // Compiler diagnostics are useful even when the server rejects the program.
  if (!compilationResponse.ok) {
    const diagnosticResponse = diagnosticResponseSchema.safeParse(responsePayload);
    // Display only diagnostics that match the server contract.
    if (diagnosticResponse.success) {
      return { kind: "failure", diagnostics: diagnosticResponse.data.diagnostics };
    }
    throw new Error(`Compilation request failed (HTTP ${compilationResponse.status}).`);
  }
  const successfulResponse = successResponseSchema.safeParse(responsePayload);
  // Only responses matching the compilation contract can replace the displayed trace.
  if (!successfulResponse.success) {
    throw new Error("The backend returned an invalid compilation trace.");
  }
  const trace = CompilationTraceApiMapper.toDomain(successfulResponse.data.trace);
  validateCompilationTrace(trace);
  return { kind: "success", trace, warnings: successfulResponse.data.warnings };
}
