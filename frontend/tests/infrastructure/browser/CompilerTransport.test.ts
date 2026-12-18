import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { preloadBrowserCompiler } from "../../../src/infrastructure/browser/BrowserCompilerClient";
import { requestCompiler } from "../../../src/infrastructure/CompilerTransport";

type TestReply = { status: number; body: string } | { error: string };

class TestCompilerWorker {
  onmessage: ((event: { data: TestReply }) => void) | null = null;
  onerror: ((event: { message: string }) => void) | null = null;
  onmessageerror: (() => void) | null = null;
  terminate = vi.fn();
  postMessage = vi.fn();

  constructor() {
    createdWorkers.push(this);
  }

  reply(data: TestReply): void {
    this.onmessage?.({ data });
  }
}

const createdWorkers: TestCompilerWorker[] = [];

beforeEach(() => {
  createdWorkers.length = 0;
  vi.stubEnv("MODE", "browser");
  vi.stubGlobal("Worker", TestCompilerWorker);
  preloadBrowserCompiler();
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

it("discards a worker that fails during preload before the first request", async () => {
  const [preloadedWorker] = createdWorkers;
  preloadedWorker.onerror?.({ message: "Worker startup failed" });

  const compilation = requestCompiler("compileJack", { sources: [] }, new AbortController().signal);

  expect(preloadedWorker.terminate).toHaveBeenCalledOnce();
  expect(preloadedWorker.postMessage).not.toHaveBeenCalled();
  expect(createdWorkers).toHaveLength(2);
  createdWorkers[1].reply({ status: 200, body: "{}" });
  expect((await compilation).status).toBe(200);
});

it.each([
  ["error", "Worker crashed", "Worker crashed"],
  ["error", "", "The browser compiler stopped."],
  ["messageerror", "", "Could not read the browser compiler response."],
])(
  "rejects a worker %s event with '%s' and retries on a new worker",
  async (event, message, expectedError) => {
    const signal = new AbortController().signal;
    const [failedWorker] = createdWorkers;
    const compilation = requestCompiler("compileJack", { sources: [] }, signal);

    if (event === "error") {
      failedWorker.onerror?.({ message });
    } else {
      failedWorker.onmessageerror?.();
    }

    await expect(compilation).rejects.toThrow(expectedError);
    expect(failedWorker.terminate).toHaveBeenCalledOnce();
    const retry = requestCompiler("compileJack", { sources: [] }, signal);
    expect(createdWorkers).toHaveLength(2);
    createdWorkers[1].reply({ status: 200, body: "{}" });
    expect((await retry).status).toBe(200);
  },
);

it("keeps a concurrent Pascal compilation running when the Jack request is cancelled", async () => {
  expect(createdWorkers).toHaveLength(1);
  const [jackWorker] = createdWorkers;
  expect(jackWorker.postMessage).not.toHaveBeenCalled();

  const jackCancellation = new AbortController();
  const jackCompilation = requestCompiler("compileJack", { sources: [] }, jackCancellation.signal);
  const pascalCompilation = requestCompiler(
    "compilePascal",
    { source: {} },
    new AbortController().signal,
  );
  expect(createdWorkers).toHaveLength(2);
  const pascalWorker = createdWorkers[1];

  jackCancellation.abort();
  await expect(jackCompilation).rejects.toMatchObject({ name: "AbortError" });
  expect(jackWorker.terminate).toHaveBeenCalledOnce();
  expect(pascalWorker.postMessage).toHaveBeenCalledWith({
    operation: "compilePascal",
    body: JSON.stringify({ source: {} }),
  });

  pascalWorker.reply({ status: 422, body: '{"diagnostics":[]}' });
  const pascalResponse = await pascalCompilation;
  expect(pascalResponse.status).toBe(422);
  expect(await pascalResponse.json()).toEqual({ diagnostics: [] });
  expect(pascalWorker.terminate).not.toHaveBeenCalled();
});

it("replaces a failed worker and reuses the replacement after a successful reply", async () => {
  const signal = new AbortController().signal;
  const firstCompilation = requestCompiler("compileJack", { sources: [] }, signal);
  const [failedWorker] = createdWorkers;
  failedWorker.reply({ error: "Java startup failed" });
  await expect(firstCompilation).rejects.toThrow("Java startup failed");
  expect(failedWorker.terminate).toHaveBeenCalledOnce();

  const retry = requestCompiler("compileJack", { sources: [] }, signal);
  const replacementWorker = createdWorkers[1];
  replacementWorker.reply({ status: 200, body: "{}" });
  await retry;

  const nextCompilation = requestCompiler("compilePascal", { source: {} }, signal);
  expect(createdWorkers).toHaveLength(2);
  expect(replacementWorker.postMessage).toHaveBeenCalledTimes(2);
  replacementWorker.reply({ status: 200, body: "{}" });
  await nextCompilation;
});
