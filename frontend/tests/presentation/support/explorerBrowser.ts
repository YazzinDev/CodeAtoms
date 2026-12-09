import { readFile } from "node:fs/promises";
import { afterAll, beforeAll, onTestFinished } from "vitest";
import type { CompilationSource } from "../../../src/application/model/CompilationSource";
import { chromium, type Browser, type Page } from "playwright-core";
import { createServer, type ViteDevServer } from "vite";

/** Each case opens a fresh workspace with isolated browser storage. */
export function useExplorerBrowser(suite: string) {
  let server: ViteDevServer;
  let browser: Browser;
  beforeAll(async () => {
    server = await createServer({
      // Parallel suites run separate Vite servers and need independent dependency caches.
      cacheDir: "node_modules/.vite-explorer-" + suite,
      server: { host: "127.0.0.1", port: 0 },
      logLevel: "silent",
    });
    await server.listen();
    browser = await chromium.launch({
      // Exercise native scrollbar clicks in headless Chromium.
      ignoreDefaultArgs: ["--hide-scrollbars"],
      channel: process.platform === "win32" ? "msedge" : undefined,
    });
  });
  afterAll(async () => {
    try {
      await browser?.close();
    } finally {
      await server?.close();
    }
  });

  return async function openExplorer(width = 1440) {
    const page = await browser.newPage({
      viewport: { width, height: 900 },
      reducedMotion: "reduce",
    });
    onTestFinished(() => page.close());
    page.setDefaultTimeout(15000);
    await page.goto(server.resolvedUrls!.local[0]);
    await page.getByRole("tab", { name: "AddOne.jack" }).waitFor();
    return page;
  };
}

/** Exercise file import and rendering with a fixed compiler response. */
export async function loadCompilation(page: Page, scenario: string) {
  const directory = new URL("../../fixtures/live-compilation/" + scenario + "/", import.meta.url);
  const request = JSON.parse(await readFile(new URL("request.json", directory), "utf8"));
  const response = await readFile(new URL("response.json", directory));
  const compiler = request.source ? "pascal" : "jack";
  const sources: CompilationSource[] = request.sources ?? [request.source];
  if (compiler === "pascal") {
    await page.getByRole("button", { name: /^Compiler:/ }).press("Enter");
    await page.keyboard.press("ArrowDown");
    await page.keyboard.press("Enter");
  }
  await page.route("**/api/compilations/" + compiler, (route) =>
    route.fulfill({ contentType: "application/json", body: response }),
  );
  await page.locator('input[type="file"]').setInputFiles(
    sources.map((source) => ({
      name: source.sourceFileName,
      mimeType: "text/plain",
      buffer: Buffer.from(source.sourceCode),
    })),
  );
  await page.getByRole("tab", { name: sources[0].sourceFileName, exact: true }).waitFor();
}
