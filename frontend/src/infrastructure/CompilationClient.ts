import type { Compiler } from "../application/ports/Compiler";
import { z } from "zod";
import type { CompilationDiagnostic } from "../application/model/CompilationDiagnostic";
import type { CompilationResult } from "../application/model/CompilationResult";
import type { CompilationSource } from "../application/model/CompilationSource";
import { TargetCompiler } from "../application/model/TargetCompiler";
import type { VmHackMapping } from "../application/model/VmHackMapping";
import type { OptimizationRule } from "../domain/model/compilation/OptimizationStep";
import { requestCompiler } from "./CompilerTransport";
import type { CompilationTraceApiDto } from "./contract/dto/CompilationTraceApiDto";
import { TextRangeApiDtoSchema } from "./contract/dto/RepresentationContentApiDto";
import { CompilationTraceApiMapper } from "./contract/mapper/CompilationTraceApiMapper";

const diagnosticSchema = z.object({
  code: z.string(),
  message: z.string(),
  phase: z.string().optional(),
  sourceFileName: z.string().optional(),
  range: TextRangeApiDtoSchema.optional(),
  line: z.number().int().positive().optional(),
  column: z.number().int().positive().optional(),
});
interface CompilationSuccessResponse {
  readonly trace: CompilationTraceApiDto;
  readonly warnings: readonly CompilationDiagnostic[];
}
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
  return compileSources("compileJack", { sources, enabledOptimizationRules, mappings }, signal);
}

/** Sends one Pascal program through the shared response and diagnostic contract. */
export async function compilePascalSource(
  source: CompilationSource,
  signal: AbortSignal,
): Promise<CompilationResult> {
  return compileSources("compilePascal", { source }, signal);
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
function compileTargetSources(
  compiler: TargetCompiler,
  sources: readonly CompilationSource[],
  signal: AbortSignal,
  enabledOptimizationRules: readonly OptimizationRule[],
  mappings: readonly VmHackMapping[],
): Promise<CompilationResult> {
  return compilerRequests[compiler](sources, signal, enabledOptimizationRules, mappings);
}

/** Maps the compiler response to the trace or diagnostics shown in the explorer. */
async function compileSources(
  operation: "compileJack" | "compilePascal",
  requestBody: object,
  signal: AbortSignal,
): Promise<CompilationResult> {
  const compilationResponse: Response = await requestCompiler(operation, requestBody, signal);
  let responsePayload: unknown;
  try {
    responsePayload = await compilationResponse.json();
  } catch {
    throw new Error(
      `The compiler returned an unreadable response (status ${compilationResponse.status}).`,
    );
  }
  // A rejected program can still have diagnostics to show in the explorer.
  if (!compilationResponse.ok) {
    return toCompilationFailure(responsePayload, compilationResponse.status);
  }
  const { trace, warnings } = responsePayload as CompilationSuccessResponse;
  return { kind: "success", trace: CompilationTraceApiMapper.toDomain(trace), warnings };
}

/** Displays compiler diagnostics when the backend supplies a structured error response. */
function toCompilationFailure(responsePayload: unknown, status: number): CompilationResult {
  const diagnosticResponse = diagnosticResponseSchema.safeParse(responsePayload);
  if (!diagnosticResponse.success) {
    throw new Error(`Compilation request failed (status ${status}).`);
  }
  return { kind: "failure", diagnostics: diagnosticResponse.data.diagnostics };
}

export const compilerClient: Compiler = { compile: compileTargetSources };
