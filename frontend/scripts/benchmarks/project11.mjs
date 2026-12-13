/**
 * Measures fragment search, hover previews and click highlights for the six
 * Project 11 programs. Two runs of OptimizationChain.jack show how the same
 * measurements vary when the compiler records its optimization steps.
 */
import assert from "node:assert/strict";
import { execFileSync, spawn } from "node:child_process";
import { createHash } from "node:crypto";
import { once } from "node:events";
import { mkdir, readFile, readdir, writeFile } from "node:fs/promises";
import os from "node:os";
import { createInterface } from "node:readline";
import { chromium } from "playwright-core";
import { createServer, preview } from "vite";
import { measureHighlights, repetitions } from "./visible-highlight.mjs";
import { measureTraversals, statistics } from "./traversal.mjs";

const resources = "../backend/src/test/resources";
const programs = ["Seven", "Average", "ConvertToBin", "ComplexArrays", "Square", "Pong"];
const reportPath = "build/project11-benchmark.md";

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

function formatReport(results, environment) {
  const heading = "| Program | Minimum (ms) | Mean (ms) | p95 (ms) | Maximum (ms) |";
  const divider = "| --- | ---: | ---: | ---: | ---: |";
  const milliseconds = new Intl.NumberFormat("en-US", {
    minimumFractionDigits: 4,
    maximumFractionDigits: 4,
  });
  const row = (cells) => "| " + cells.join(" | ") + " |";
  const lines = [
    "# How quickly does the compiler explorer highlight related fragments?",
    "",
    "The tables cover the six Nand2Tetris Project 11 programs and two compilations of OptimizationChain.jack. Each row describes one loaded trace. Search times cover the traversal alone. The browser measurements include the work needed to draw the result.",
    "",
    "## Fragment search",
    "",
    "The search starts once from every fragment in every representation. After one warm-up pass, it repeats three times, reversing the order of the starting fragments on each pass. Each fragment contributes its median time to the table. The last two columns identify the fragments with the fastest and slowest median searches.",
    "",
    heading + " Starting fragments | Fastest start | Slowest start |",
    divider + " ---: | --- | --- |",
  ];
  for (const { program, search } of results) {
    lines.push(
      row([
        program,
        ...search.values.map(milliseconds.format),
        search.fragments,
        search.fastest,
        search.slowest,
      ]),
    );
  }
  lines.push(
    "",
    "## Time from click to visible highlight",
    "",
    "The browser selects the class at the root of the original syntax tree, the first statement in Main.main or OptimizationChain.calculate, and the first VM instruction that accesses memory. In each case the pointer is already over the fragment, so the click confirms the preview.",
    "",
    `For each fragment, an initial click establishes what the completed highlight looks like. The benchmark then measures ${repetitions} clicks, clearing the selection between clicks. Each row summarizes ${3 * repetitions} measurements. Timing starts at pointer-down and ends at the first recorded frame where at least 90% of the sampled highlight pixels match the reference in every affected panel.`,
    "",
    heading,
    divider,
  );
  for (const { program, ui } of results) {
    const values = statistics(ui.flatMap((scenario) => scenario.times.click));
    lines.push(row([program, ...values.map(milliseconds.format)]));
  }
  lines.push(
    "",
    "## Time from mouse movement to visible preview",
    "",
    `The pointer moves from outside the panels onto each of the same three fragments, with the selection cleared. The panels retain the scroll positions from the click trials. Timing starts at the pointer movement on the fragment and ends at the first frame that matches the preview reference in every affected panel. Each row includes ${repetitions} movements per fragment, or ${3 * repetitions} in total.`,
    "",
    heading,
    divider,
  );
  for (const { program, ui } of results) {
    const values = statistics(ui.flatMap((scenario) => scenario.times.hover));
    lines.push(row([program, ...values.map(milliseconds.format)]));
  }
  lines.push(
    "",
    "## How to read the results",
    "",
    "About 95% of the measured times fall at or below the 95th percentile (p95). The benchmark calculates it by linear interpolation. Compilation, trace loading and indexing finish before timing begins.",
    "",
    "The browser samples every other pixel in both directions. A pixel counts if its reference color differs from both the view before the input and the view with the relevant highlight hidden by more than 12 levels in any RGB channel. A pixel matches if all three channels are within 10 levels of the reference. The same 90% threshold applies to clicks and previews. The recording can skip frames, so a highlight may have appeared earlier than the first matching frame.",
    "",
    "## Programs and test environment",
    "",
    "All runs use the same local VM-to-Hack mappings. The six Project 11 programs run with AST optimizations off. OptimizationChain.jack runs once with all rules off and once with all rules on. The source tab shows the original and final optimization states, while the search can reach intermediate states as well. Optimization also changes the generated code, the set of starting fragments and the panels on screen. The timing difference therefore reflects more than the cost of the extra trace states.",
    "",
    "| Program | Optimization steps | Representations | Relations | Final stage | Fragments selected in the browser |",
    "| --- | ---: | ---: | ---: | --- | --- |",
  );
  for (const { program, steps, stages, search, end, ui } of results) {
    const starts = ui.map((scenario) => scenario.label + " (" + scenario.id + ")").join(", ");
    lines.push(row([program, steps, stages, search.relations, end, starts]));
  }
  lines.push(
    "",
    `- Run: ${new Date().toISOString()} (UTC), commit \`${environment.commit}\`.`,
    `- Machine: ${os.cpus()[0].model.trim()}, ${os.type()} ${os.release()}.`,
    `- Runtime: Node.js ${process.version} and headless Chromium ${environment.browser}. The production build ran at 1920 × 900 CSS pixels, with a device scale factor of 1 and reduced motion enabled.`,
    `- Compiler JAR (SHA-256): \`${environment.jar}\`.`,
    `- VM-to-Hack mappings (SHA-256): \`${environment.mappings}\`.`,
    "",
    "To repeat the measurements, run `make frontend-benchmark` from the repository root.",
  );
  return lines.join("\n") + "\n";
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
        sources: chainSources,
        sourceFile: chainFile,
        functionLabel: "Function OptimizationChain.calculate",
        enabledOptimizationRules: enabled ? Object.values(OptimizationRule) : [],
      });
    }
    const results = [];
    for (const { program, sources, sourceFile, functionLabel, enabledOptimizationRules } of cases) {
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
        ui,
        search,
        steps,
        stages: trace.representations.length,
        end: trace.representations.at(-1).displayName,
      });
      body = undefined;
    }
    await mkdir("build", { recursive: true });
    const commit = execFileSync("git", ["rev-parse", "--short", "HEAD"], {
      encoding: "utf8",
    }).trim();
    await writeFile(
      reportPath,
      formatReport(results, {
        commit,
        browser: browser.version(),
        jar: compiler.digest,
        mappings: createHash("sha256").update(mappingFile).digest("hex"),
      }),
    );
    console.log(reportPath);
  } finally {
    await Promise.allSettled([browser?.close(), app?.close(), modules?.close(), compiler.close()]);
  }
}

await run();
