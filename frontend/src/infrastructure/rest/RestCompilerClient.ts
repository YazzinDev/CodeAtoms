import type { CompilerOperation } from "../CompilerTransport";

const restEndpoints: Record<CompilerOperation, string> = {
  compileJack: "/api/compilations/jack",
  compilePascal: "/api/compilations/pascal",
  validateMapping: "/api/mappings/vm-hack/validate",
};

/** Sends a compiler request to the Spring HTTP endpoint. */
export async function requestRestCompiler(
  operation: CompilerOperation,
  body: string,
  signal: AbortSignal,
): Promise<Response> {
  try {
    return await fetch(restEndpoints[operation], {
      method: "POST",
      headers: { "Content-Type": "application/json", Accept: "application/json" },
      body,
      signal,
    });
  } catch (connectionError) {
    // Callers use the original cancellation reason to discard superseded requests.
    if (signal.aborted) {
      throw connectionError;
    }
    throw new Error("Spring backend is unreachable.", { cause: connectionError });
  }
}
