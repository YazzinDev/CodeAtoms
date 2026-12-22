/**
 * Measures fragment search, hover previews and click highlights for the
 * Project 11 programs. Two runs of OptimizationChain.jack show how the same
 * measurements vary when the compiler records its optimization steps.
 */
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { createHash } from "node:crypto";
import { once } from "node:events";
import { mkdir, readFile, readdir, writeFile } from "node:fs/promises";
import os from "node:os";
import { createInterface } from "node:readline";
import { chromium } from "playwright-core";
import { createServer, preview } from "vite";
import { taskOutput, revision } from "../../../scripts/reports/report.mjs";
import { measureHighlights, repetitions } from "./visible-highlight.mjs";
import { measureTraversals } from "./traversal.mjs";

const resources = "../backend/src/test/resources";
const programs = ["Seven", "Average", "ConvertToBin", "ComplexArrays", "Square", "Pong"];
const reportPath = taskOutput("benchmarks/project11/results.json");

async function startCompiler() {
  const jar = "../backend/build/libs/compiler-rest.jar";
  const digest = createHash("sha256")
    .update(await readFile(jar))
    .digest("hex");
  const child = spawn(
    "java",
    ["-Xmx1g", "-jar", jar, "--server.address=127.0.0.1", "--server.port=0"],
    {
      windowsHide: true,
      stdio: ["ignore", "pipe", "inherit"],
    },
  );
  const lines = createInterface({ input: child.stdout });
  try {
    const port = await new Promise((resolve, reject) => {
      child.once("error", reject);
      child.once("exit", (code) => reject(new Error("Compiler exited with code " + code)));
      lines.on("line", (line) => {
        const match = /Tomcat started on port (\d+)/.exec(line);
        if (match) {
          resolve(Number(match[1]));
        }
      });
    });
    return {
      url: "http://127.0.0.1:" + port + "/api/compilations/jack",
      digest,
      async close() {
        if (child.exitCode === null && child.signalCode === null) {
          const exited = once(child, "exit");
          child.kill();
          await exited;
        }
      },
    };
  } catch (error) {
    child.kill();
    throw error;
  }
}

async function loadSources(directory, files) {
  return Promise.all(
    files.map(async (sourceFileName) => ({
      sourceFileName,
      sourceCode: await readFile(directory + "/" + sourceFileName, "utf8"),
    })),
  );
}

function selectScenarios(panelsInTab, indices, traverse, projectTreeRows, functionLabel) {
  const ast = panelsInTab.find((r) => r.displayName === "AST");
  const root = ast.content.root;
  const functionNode = root.children.find((n) => n.label === functionLabel);
  const statement = functionNode.children.find((n) => n.label === "Statements").children[0];
  const rows = projectTreeRows(root);
  const astStarts = [root, statement].map((node) => ({
    id: node.fragmentId,
    panel: "AST",
    index: rows.findIndex((row) => row.node === node),
    label: node.label,
  }));
  const vm = panelsInTab.find((r) => r.displayName === "VM");
  const firstMemoryAccess = vm.content.fragmentTextMappings
    .filter(
      (mapping) =>
        indices.fragmentById.get(mapping.fragmentId).type === "MEMORY_ACCESS_INSTRUCTION",
    )
    .sort((a, b) => a.ranges[0].startOffset - b.ranges[0].startOffset)[0];
  const range = firstMemoryAccess.ranges[0];
  const vmStart = {
    id: firstMemoryAccess.fragmentId,
    panel: "VM",
    label: vm.content.text.slice(range.startOffset, range.endOffset + 1),
  };

  return [...astStarts, vmStart].map((start) => {
    const result = traverse(start.id, indices);
    const destinations = new Set(
      [...result.fragments, ...result.contextualFragments].map((id) =>
        indices.representationByFragmentId.get(id),
      ),
    );
    const panels = panelsInTab.filter((r) => destinations.has(r)).map((r) => r.displayName);
    assert.ok(
      panels.includes("Jack") && panels.includes("AST") && panels.includes("VM"),
      start.label,
    );
    return { ...start, panels };
  });
}

async function run() {
  const mappingFile = await readFile(resources + "/local-mappings/vm-hack-mappings.json");
  const { mappings } = JSON.parse(mappingFile);
  const compiler = await startCompiler();
  let modules, app, browser, body;
  try {
    modules = await createServer({
      configFile: false,
      server: { middlewareMode: true, ws: false, watch: null },
      appType: "custom",
      logLevel: "silent",
    });
    const load = (path) => modules.ssrLoadModule("/src/" + path + ".ts");
    const { deserializeCompilationTrace } = await load(
      "infrastructure/serialization/CompilationTraceSerializer",
    );
    const { buildGraphIndices } = await load("domain/services/GraphIndexBuilder");
    const { projectTreeRows } = await load("application/services/TreeRowProjectionService");
    const { selectMainViewRepresentations } = await load("application/services/TraceTabService");
    const { OptimizationRule } = await load("domain/model/compilation/OptimizationStep");
    const { traverseRepresentationsBreadthFirst: traverse } = await load(
      "domain/services/GraphTraversal",
    );
    app = await preview({
      preview: { host: "127.0.0.1", port: 0 },
      logLevel: "silent",
      plugins: [
        {
          name: "benchmark-trace",
          configurePreviewServer(server) {
            server.middlewares.use("/api/compilations/jack", (req, res) => {
              req.resume();
              res.setHeader("Content-Type", "application/json");
              res.end(body);
            });
          },
        },
      ],
    });
    browser = await chromium.launch({
      channel: process.platform === "win32" ? "msedge" : undefined,
    });
    const cases = [];
    for (const program of programs) {
      const directory = resources + "/nand2tetris-project11/" + program;
      const files = (await readdir(directory)).filter((file) => file.endsWith(".jack")).sort();
      cases.push({
        program,
        suite: "Project 11",
        sources: await loadSources(directory, files),
        sourceFile: "Main.jack",
        functionLabel: "Function Main.main",
        enabledOptimizationRules: [],
      });
    }
    const chainFile = "OptimizationChain.jack";
    const chainSources = await loadSources(
      resources + "/jack-programs/optimization-experiments/behavior",
      [chainFile],
    );
    for (const enabled of [false, true]) {
      cases.push({
        program: "OptimizationChain (" + (enabled ? "on" : "off") + ")",
        suite: "OptimizationChain",
        sources: chainSources,
        sourceFile: chainFile,
        functionLabel: "Function OptimizationChain.calculate",
        enabledOptimizationRules: enabled ? Object.values(OptimizationRule) : [],
      });
    }
    const results = [];
    for (const {
      program,
      suite,
      sources,
      sourceFile,
      functionLabel,
      enabledOptimizationRules,
    } of cases) {
      console.log(program + ": compiling");
      const response = await fetch(compiler.url, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ sources, mappings, enabledOptimizationRules }),
      });
      if (!response.ok) {
        throw Error(program + " " + response.status + " " + (await response.text()));
      }
      body = await response.text();
      const { trace: payload, warnings } = JSON.parse(body);
      const trace = deserializeCompilationTrace(JSON.stringify(payload));
      assert.ok(
        trace.representations.some((r) => r.displayName === "Hack"),
        "Missing Hack output for " + program,
      );
      const indices = buildGraphIndices(trace);
      const steps = trace.optimizationSteps.length;
      assert.ok(
        enabledOptimizationRules.length ? steps >= 2 : steps === 0,
        "Unexpected optimization steps for " + program,
      );
      const panelsInTab = selectMainViewRepresentations(trace).filter((r) =>
        r.sources.includes(sourceFile),
      );
      const scenarios = selectScenarios(
        panelsInTab,
        indices,
        traverse,
        projectTreeRows,
        functionLabel,
      );
      console.log(program + ": measuring visible highlights");
      const ui = await measureHighlights(
        browser,
        app.resolvedUrls.local[0],
        sources,
        sourceFile,
        scenarios,
        warnings.length > 0,
      );
      console.log(program + ": traversing " + indices.fragmentById.size + " starts");
      const search = measureTraversals(trace, indices, traverse);
      results.push({
        program,
        suite,
        ui,
        search,
        steps,
        stages: trace.representations.length,
        end: trace.representations.at(-1).displayName,
      });
      body = undefined;
    }
    const environment = {
      revision: revision(),
      date: new Date().toISOString(),
      cpu: os.cpus()[0].model.trim(),
      os: os.type() + " " + os.release(),
      node: process.version,
      browser: browser.version(),
      viewport: "1920 x 900 CSS pixels, scale 1, reduced motion",
      jarSha256: compiler.digest,
      mappingsSha256: createHash("sha256").update(mappingFile).digest("hex"),
    };
    await mkdir(taskOutput("benchmarks/project11"), { recursive: true });
    const data = { environment, repetitions, results };
    await writeFile(reportPath, JSON.stringify(data, null, 2) + "\n");
  } finally {
    await Promise.allSettled([browser?.close(), app?.close(), modules?.close(), compiler.close()]);
  }
}

await run();
