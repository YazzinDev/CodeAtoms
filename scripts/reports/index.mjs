import { publish, read } from "./report.mjs";
import { coverageReport, testReport, traceReport } from "./verification.mjs";
import { accessibilityReport, benchmarkReport } from "./measurements.mjs";

export function refresh(printCoverage = false) {
  const traces = read("tests/backend/traceEvaluationTest/run.json");
  const accessibility = read("accessibility/run.json");
  publish({
    tests: testReport(),
    coverage: coverageReport(
      read("coverage/backend/run.json"),
      read("coverage/frontend/run.json"),
      printCoverage,
    ),
    accessibility: accessibilityReport(
      accessibility,
      accessibility?.hasResults === false ? undefined : read("accessibility/results.json"),
    ),
    traces: traceReport(
      traces,
      traces?.hasTraces === false ? undefined : read("traces/results.json"),
    ),
    benchmarks: benchmarkReport(
      read("benchmarks/project11/run.json"),
      read("benchmarks/trees/run.json"),
    ),
  });
}
