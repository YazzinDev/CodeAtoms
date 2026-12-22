import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, rmSync } from "node:fs";
import { join } from "node:path";
import { publishEvidence } from "../../scripts/reports/evidence.mjs";
import { refresh } from "../../scripts/reports/index.mjs";
import {
  directory,
  evidence,
  link,
  readOutput,
  record,
  taskOutput,
} from "../../scripts/reports/report.mjs";
import { statistics } from "./benchmarks/traversal.mjs";

const [task, ...args] = process.argv.slice(2);
const paths = {
  tests: "tests/frontend",
  coverage: "tests/frontend",
  browser: "tests/browser",
  accessibility: "accessibility",
  trees: "benchmarks/trees",
  project11: "benchmarks/project11",
};
const path = paths[task];
const output = path + "/results.json";

function run(...command) {
  const result = spawnSync(process.execPath, command, { stdio: "inherit", windowsHide: true });
  if (result.error) {
    console.error(result.error.message);
  }
  return result.status ?? 1;
}

function execute() {
  const vitest = "node_modules/vitest/vitest.mjs";
  if (task === "project11") {
    return (
      run("node_modules/vite/bin/vite.js", "build") ||
      run("scripts/benchmarks/project11.mjs", ...args)
    );
  }
  if (task === "browser") {
    return run(
      "--test",
      "--test-reporter=spec",
      "--test-reporter-destination=stdout",
      "--test-reporter=./scripts/browser-results.mjs",
      "--test-reporter-destination=" + taskOutput(output),
      ...args,
    );
  }
  if (task === "accessibility") {
    return run(vitest, "run", ...args);
  }

  const mode = task === "trees" ? ["bench", "--run"] : ["run"];
  if (task === "coverage") {
    mode.push("--coverage", "--coverage.reportsDirectory=" + taskOutput("coverage/frontend"));
  }
  return run(
    vitest,
    ...mode,
    "--reporter=default",
    "--reporter=json",
    "--outputFile.json=" + taskOutput(output),
    ...args,
  );
}

function collect(data, failedTask) {
  if (task === "accessibility") {
    const source = data
      ? link("Checks by view", path + "/details.md") + " · " + link("Raw results", output)
      : "Accessibility";
    return { source, hasResults: !!data, partial: !data?.complete, failedTask };
  }
  if (task === "project11") {
    const rows = data?.results.map(({ program, suite, search, ui }) => ({
      program,
      suite,
      search: search.values[2],
      click: statistics(ui.flatMap((item) => item.times.click))[2],
      preview: statistics(ui.flatMap((item) => item.times.hover))[2],
    }));
    return {
      rows,
      failedTask,
      samples: data?.results[0]?.ui.reduce((sum, item) => sum + item.times.click.length, 0),
      source: data ? link("Highlight timings and environment", output) : "Highlight timings",
    };
  }
  if (task === "trees") {
    const rows = data?.testResults.flatMap((file) =>
      file.assertionResults.flatMap((test) =>
        test.benchmarks.flatMap((benchmark) =>
          benchmark.tasks.map((item) => [
            test.title,
            item.name,
            (item.latency.mean * 1000).toLocaleString("en-US", { maximumFractionDigits: 2 }),
          ]),
        ),
      ),
    );
    return {
      rows,
      failedTask,
      partial: !rows?.length || args.length > 0,
      source: data ? link("Tree timings", output) : "Tree timings",
    };
  }
  if (task === "browser") {
    return {
      failedTask,
      total: data?.length,
      failed: data?.filter((item) => item.failed).length,
      skipped: data?.filter((item) => item.skipped).length,
      partial: !data?.length || data.some((item) => item.skipped),
      source: data ? link("Browser tests", output) : "Browser tests",
    };
  }

  const total = data?.numTotalTests;
  const failed = data?.numFailedTests;
  const skipped = total && total - failed - data.numPassedTests;
  const filtered = args.length > 0;
  if (task === "coverage") {
    const summary = "coverage/frontend/coverage-summary.json";
    const metrics = existsSync(taskOutput("coverage/frontend/index.html"))
      ? readOutput(summary)?.total
      : undefined;
    if (metrics) {
      publishEvidence(taskOutput("coverage/frontend"), evidence("coverage/frontend"));
    }
    record("coverage/frontend", {
      metrics,
      failedTask: failedTask || !metrics,
      batch: process.env.REPORT_BATCH,
      partial: !!skipped || filtered || !process.env.REPORT_BATCH,
      source: metrics
        ? link("Vitest coverage", "coverage/frontend/index.html") + " · " + link("JSON", summary)
        : "Vitest coverage",
    });
  }
  return {
    failedTask,
    total,
    failed,
    skipped,
    filtered,
    partial: !!skipped || filtered || !total,
    source: data ? link("Frontend tests", output) : "Frontend tests",
  };
}

// A task reads only its own output. A failed test can still produce complete diagnostics.
mkdirSync(directory, { recursive: true });
const workspace = mkdtempSync(join(directory, "../report-"));
process.env.REPORT_OUTPUT = workspace;
try {
  mkdirSync(taskOutput(path), { recursive: true });
  const code = execute();
  const complete = task !== "accessibility" || existsSync(taskOutput(path + "/details.md"));
  const data = complete ? readOutput(output) : undefined;
  const result = collect(data, code !== 0 || !data);
  if (data) {
    publishEvidence(taskOutput(path), evidence(path));
  }
  record(path, result);
  refresh();
  process.exitCode = code || Number(result.failedTask);
} finally {
  rmSync(workspace, { recursive: true, force: true });
}
