import { requestBrowserCompiler } from "./browser/BrowserCompilerClient";
import { requestRestCompiler } from "./rest/RestCompilerClient";

export type CompilerOperation = "compileJack" | "compilePascal" | "validateMapping";

/** Sends a compiler request through the transport selected for this build. */
export async function requestCompiler(
  operation: CompilerOperation,
  requestPayload: object,
  signal: AbortSignal,
): Promise<Response> {
  const body = JSON.stringify(requestPayload);
  if (import.meta.env.MODE === "browser") {
    return requestBrowserCompiler({ operation, body }, signal);
  }
  return requestRestCompiler(operation, body, signal);
}
