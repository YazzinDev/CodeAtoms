import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { after, before, describe, it } from "node:test";
import { chromium } from "playwright-core";
import { preview } from "vite";

const compilationRequestFixtures = new URL(
  "../../../../backend/src/test/resources/http-contract/compilation-requests/",
  import.meta.url,
);
const unreadableRequestMessage = "Request body must be valid compilation JSON.";

describe("the packaged compiler worker", { timeout: 180_000 }, () => {
  let previewServer;
  let browser;
  let compilerWorkerHandle;

  before(async () => {
    previewServer = await preview({
      mode: "browser",
      preview: { host: "127.0.0.1", port: 0 },
      logLevel: "silent",
    });
    browser = await chromium.launch({
      channel: process.platform === "win32" ? "msedge" : undefined,
    });
    // Assert English validation messages under a different browser locale.
    const page = await browser.newPage({ locale: "de-DE" });
    // Use one same-origin worker so raw requests exercise the packaged Java controllers.
    await page.route("**/worker-test", (route) =>
      route.fulfill({ contentType: "text/html", body: "<!doctype html>" }),
    );
    const previewPort = previewServer.httpServer.address().port;
    await page.goto(`http://127.0.0.1:${previewPort}/worker-test`);
    compilerWorkerHandle = await page.evaluateHandle(() => new Worker("/compiler-worker.js"));
  });

  after(async () => {
    try {
      await browser?.close();
    } finally {
      await previewServer?.close();
    }
  });

  async function requestCompiler(operation, requestBody, expectedStatus) {
    const workerReply = await compilerWorkerHandle.evaluate(sendRequest, {
      operation,
      body: requestBody,
    });
    assert.equal(workerReply.status, expectedStatus, workerReply.error);
    return JSON.parse(workerReply.body);
  }

  it("returns the submitted Jack source, AST root and mapping warning", async () => {
    const requestBody = await readRequestFixture("valid/omitted-rules.json");
    const { trace, warnings } = await requestCompiler("compileJack", requestBody, 200);
    const jackSource = trace.representations.find(
      (representation) => representation.displayName === "Jack",
    );
    const ast = trace.representations.find(
      (representation) => representation.displayName === "AST",
    );
    assert.equal(jackSource.content.text, "class Example {}");
    assert.deepEqual(Object.keys(ast.content), ["root"]);
    assert.equal(ast.content.root.label, "Class Example");
    assert.deepEqual(
      warnings.map((warning) => warning.code),
      ["INCOMPLETE_VM_HACK_MAPPINGS"],
    );
  });

  it("returns the change relation for a Jack optimization step", async () => {
    const requestBody = JSON.stringify({
      sources: [
        {
          sourceFileName: "Example.jack",
          sourceCode: "class Example { function int value() { return 1 + 2; } }",
        },
      ],
      enabledOptimizationRules: ["CONSTANT_FOLDING"],
    });
    const { trace } = await requestCompiler("compileJack", requestBody, 200);

    assert.equal(trace.optimizationSteps.length, 1);
    const [optimizationStep] = trace.optimizationSteps;
    const changeRelation = trace.relations.find(
      (relation) => relation.id === optimizationStep.changeRelationId,
    );
    assert.equal(changeRelation?.type, "OPTIMIZED_TO");
  });

  it("returns the Pascal parse tree root and generated Jasmin", async () => {
    const requestBody = JSON.stringify({
      source: { sourceFileName: "hello.pas", sourceCode: "program hello; begin end." },
    });
    const { trace } = await requestCompiler("compilePascal", requestBody, 200);
    const parseTree = trace.representations.find(
      (representation) => representation.displayName === "Parse Tree",
    );
    const jasmin = trace.representations.find(
      (representation) => representation.displayName === "Jasmin",
    );
    assert.deepEqual(Object.keys(parseTree.content), ["root"]);
    assert.equal(parseTree.content.root.label, "Program hello");
    assert.match(jasmin.content.text, /\.class public hello/);
  });

  it("preserves the Jack syntax diagnostic for an empty source", async () => {
    const requestBody = JSON.stringify({
      sources: [{ sourceFileName: "Empty.jack", sourceCode: "" }],
    });
    const { diagnostics } = await requestCompiler("compileJack", requestBody, 400);
    assert.deepEqual(diagnostics, [
      {
        code: "SYNTAX_ERROR",
        phase: "PARSING",
        message: "mismatched input '<EOF>' expecting 'class'",
        sourceFileName: "Empty.jack",
        line: 1,
        column: 1,
      },
    ]);
  });

  it("returns failed CPU cases for a runnable mapping", async () => {
    const requestBody = JSON.stringify({ mapping: { vm: "neg", hack: ["@SP"] } });
    const validationReport = await requestCompiler("validateMapping", requestBody, 200);
    assert.equal(validationReport.vmPattern, "neg");
    assert.equal(validationReport.passed, false);
    assert.ok(validationReport.cases.length > 0);
  });

  it("rejects an invalid Hack instruction with a mapping diagnostic", async () => {
    const requestBody = JSON.stringify({ mapping: { vm: "add", hack: ["D=BAD"] } });
    const { diagnostics } = await requestCompiler("validateMapping", requestBody, 422);
    assert.deepEqual(diagnostics, [
      {
        code: "INVALID_VM_HACK_MAPPING",
        message: "Invalid mapping 'add': Invalid Hack template line: D=BAD",
      },
    ]);
  });

  it("returns the field messages for invalid Jack sources", async () => {
    for (const [fixtureName, message] of [
      ["source-fields/duplicate-names.json", "sourceFileName must be unique within sources"],
      ["source-fields/blank-name.json", "sourceFileName must not be blank"],
      ["source-fields/null-source-code.json", "sourceCode must not be null"],
      ["invalid/null-source-entry.json", "sources must not contain null entries"],
    ]) {
      await assertInvalidRequest("compileJack", await readRequestFixture(fixtureName), [message]);
    }
    await assertInvalidRequest("compileJack", await readRequestFixture("syntax/malformed.txt"));
  });

  it("validates element constraints in Jack optimization and mapping lists", async () => {
    const sources = [{ sourceFileName: "Main.jack", sourceCode: "class Main {}" }];
    const requestBodies = [
      { sources, enabledOptimizationRules: [null] },
      { sources, mappings: [null] },
      { sources, mappings: [{ vm: "neg", hack: ["@SP", null] }] },
    ];
    for (const requestBody of requestBodies) {
      await assertInvalidRequest("compileJack", JSON.stringify(requestBody), ["must not be null"]);
    }
  });

  it("returns multiple Jack validation messages in field-path order", async () => {
    const requestBody = JSON.stringify({
      sources: [{ sourceFileName: "", sourceCode: null }],
      mappings: [{ vm: "", hack: [] }],
    });
    await assertInvalidRequest("compileJack", requestBody, [
      "must not be empty",
      "must not be blank",
      "sourceCode must not be null",
      "sourceFileName must not be blank",
    ]);
  });

  it("rejects missing Pascal sources and incomplete mapping payloads", async () => {
    await assertInvalidRequest("compilePascal", "");
    await assertInvalidRequest("compilePascal", "{}", ["must not be null"]);
    await assertInvalidRequest("compilePascal", "null");
    await assertInvalidRequest("compilePascal", JSON.stringify({ source: null }), [
      "must not be null",
    ]);
    await assertInvalidRequest(
      "compilePascal",
      JSON.stringify({ source: { sourceFileName: "hello.pas", sourceCode: null } }),
      ["sourceCode must not be null"],
    );
    await assertInvalidRequest(
      "compilePascal",
      '{"source":{"sourceFileName":"a.pas","sourceCode":""},"other":]}',
    );
    await assertInvalidRequest("validateMapping", "{}", ["must not be null"]);
    await assertInvalidRequest("validateMapping", JSON.stringify({ mapping: null }), [
      "must not be null",
    ]);
    await assertInvalidRequest(
      "validateMapping",
      JSON.stringify({ mapping: { vm: "neg", hack: [null] } }),
      ["must not be null"],
    );
  });

  it("rejects an operation outside the compiler endpoints", async () => {
    await assertInvalidRequest("toString", "{}");
  });

  async function assertInvalidRequest(
    operation,
    requestBody,
    messages = [unreadableRequestMessage],
  ) {
    const { diagnostics } = await requestCompiler(operation, requestBody, 400);
    assert.deepEqual(
      diagnostics,
      messages.map((message) => ({ code: "INVALID_REQUEST", message })),
    );
  }
});

function readRequestFixture(fixtureName) {
  return readFile(new URL(fixtureName, compilationRequestFixtures), "utf8");
}

// Playwright executes this function in the page that owns the worker.
function sendRequest(compilerWorker, requestMessage) {
  return new Promise((resolve, reject) => {
    compilerWorker.onmessage = (replyEvent) => resolve(replyEvent.data);
    compilerWorker.onerror = (errorEvent) => reject(new Error(errorEvent.message));
    compilerWorker.postMessage(requestMessage);
  });
}
