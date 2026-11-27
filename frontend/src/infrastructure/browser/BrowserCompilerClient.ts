import type { CompilerOperation } from "../CompilerTransport";

type BrowserCompilerReply =
  | { readonly status: number; readonly body: string }
  | { readonly error: string };

export interface CompilerWorkerMessage {
  readonly operation: CompilerOperation;
  readonly body: string;
}

let idleCompilerWorker: Worker | undefined;

/** Starts Java while the explorer opens so the first request can reuse the worker. */
export function preloadBrowserCompiler(): void {
  try {
    const compilerWorker = createCompilerWorker();
    retainIdleCompilerWorker(compilerWorker);
    compilerWorker.onerror = () => {
      compilerWorker.terminate();
      // Another request may already own the idle slot.
      if (idleCompilerWorker === compilerWorker) {
        idleCompilerWorker = undefined;
      }
    };
  } catch {
    // The first request retries and reports worker startup errors through the compiler UI.
  }
}

function createCompilerWorker(): Worker {
  return new Worker(import.meta.env.BASE_URL + "compiler-worker.js");
}

/** Keeps one warm JVM when concurrent requests finish. */
function retainIdleCompilerWorker(compilerWorker: Worker): void {
  idleCompilerWorker?.terminate();
  idleCompilerWorker = compilerWorker;
}

/** Reserves a worker for one request so cancellation cannot interrupt another compilation. */
export async function requestBrowserCompiler(
  message: CompilerWorkerMessage,
  signal: AbortSignal,
): Promise<Response> {
  signal.throwIfAborted();
  const compilerWorker = idleCompilerWorker ?? createCompilerWorker();
  idleCompilerWorker = undefined;

  try {
    const reply = await sendWorkerMessage(compilerWorker, message, signal);
    // A runtime error requires a fresh JVM for the next request.
    if ("error" in reply) {
      throw new Error(reply.error);
    }
    const response = new Response(reply.body, {
      status: reply.status,
      headers: { "Content-Type": "application/json" },
    });
    retainIdleCompilerWorker(compilerWorker);
    return response;
  } catch (workerError) {
    compilerWorker.terminate();
    throw workerError;
  }
}

/** Waits for the worker reply, a communication failure or cancellation. */
async function sendWorkerMessage(
  compilerWorker: Worker,
  message: CompilerWorkerMessage,
  signal: AbortSignal,
): Promise<BrowserCompilerReply> {
  const requestListeners = new AbortController();
  try {
    return await new Promise<BrowserCompilerReply>((resolve, reject) => {
      signal.addEventListener("abort", () => reject(signal.reason), {
        once: true,
        signal: requestListeners.signal,
      });
      compilerWorker.onerror = (errorEvent) =>
        reject(new Error(errorEvent.message || "The browser compiler stopped."));
      compilerWorker.onmessageerror = () =>
        reject(new Error("Could not read the browser compiler response."));
      compilerWorker.onmessage = (replyEvent: MessageEvent<BrowserCompilerReply>) =>
        resolve(replyEvent.data);
      compilerWorker.postMessage(message);
    });
  } finally {
    requestListeners.abort();
    compilerWorker.onerror = null;
    compilerWorker.onmessageerror = null;
    compilerWorker.onmessage = null;
  }
}
