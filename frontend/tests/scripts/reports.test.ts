import { expect, it } from "vitest";
import { accessibilityReport, benchmarkReport } from "../../../scripts/reports/measurements.mjs";
import { coverageReport, traceReport } from "../../../scripts/reports/verification.mjs";

const run = { revision: "abc1234", date: "2026-12-22T10:00:00Z", source: "Sample", batch: "one" };

it("combines counts before rounding coverage and keeps independent runs separate", () => {
  // Arrange
  const lines = { covered: 1, total: 4 };
  const functions = { covered: 1, total: 1 };
  const branches = { covered: 0, total: 0 };
  const backend = { ...run, metrics: { LINE: lines, METHOD: functions, BRANCH: branches } };
  const frontend = { ...run, metrics: { lines: { covered: 1, total: 1 }, functions, branches } };

  // Act
  const together = coverageReport(backend, frontend);
  const separate = coverageReport(backend, { ...frontend, batch: "two" });

  // Assert
  expect(together.markdown).toContain("| Lines | 25.00% | 100.00% | 40.00% |");
  expect(together.markdown).toContain("| Branches | n/a | n/a | n/a |");
  expect(separate.markdown).toContain("| Lines | 25.00% | 100.00% | n/a |");
  expect(separate.status).toBe("Partial");
});

it("reports axe counts without naming individual controls or views", () => {
  // Arrange
  const level = { flagged: [], incomplete: [] };
  const scan = {
    mode: "no-preference",
    view: "Example editor",
    required: {
      ...level,
      incomplete: [{ rule: "label-content-name-mismatch", targets: ["close"] }],
    },
    enhanced: {
      ...level,
      flagged: [{ targets: ["button", "option"] }],
      known: [{ component: "Example button" }],
    },
    samples: [{ minimum: 4.1, estimateOnly: true }, { minimum: 5.2 }],
  };

  // Act
  const report = accessibilityReport(run, {
    suites: [{ tests: [{ state: "passed", evidence: { scans: [scan] } }] }],
    environment: { browser: "Chromium", axe: "4" },
  });

  // Assert
  expect(report.summary).toContain("1 of 1 tests passed");
  expect(report.summary).toContain("2 AAA");
  expect(report.markdown).toContain("| Standard | 0 | 1 | 2 | 0 |");
  expect(report.markdown).toContain("| Standard | 1 | 0 | 1 |");
  expect(report.markdown).not.toMatch(/example button|example editor/i);
  expect(report.markdown).not.toContain("Higher contrast");
});

it("distinguishes skipped trace cases from passing traces and counts each relation once", () => {
  // Arrange
  const cases = {
    A: { result: "Skipped" },
    B: {
      result: "Passed",
      expectedWarning: "INCOMPLETE_VM_HACK_MAPPINGS",
      measurements: { stage: "VM", fragments: 7, relations: { CONTAINS: 5, MAPS_TO: 3 } },
    },
  };

  // Act
  const report = traceReport({ ...run, partial: true }, { cases, expected: 2, java: "21" });

  // Assert
  expect(report.status).toBe("Partial");
  expect(report.summary).toContain("1 of 2");
  expect(report.markdown).toContain("| VM | 1 | 7 | 8 |");
  expect(report.markdown).not.toContain("Incomplete mappings");
  expect(report.markdown).toContain(
    "Structural checks cannot determine whether a relation connects the correct fragments.",
  );
});

it("summarizes violations separately for each recorded contrast mode", () => {
  // Arrange
  const clean = { flagged: [], incomplete: [] };
  const scans = [
    {
      mode: "no-preference",
      required: clean,
      enhanced: { ...clean, flagged: [{ targets: ["a", "b"] }] },
      samples: [],
    },
    {
      mode: "more",
      required: { ...clean, flagged: [{ targets: ["c"] }] },
      enhanced: clean,
      samples: [],
    },
  ];

  // Act
  const report = accessibilityReport(run, {
    suites: [{ tests: [{ state: "passed", evidence: { scans } }] }],
    environment: { browser: "Chromium", axe: "4" },
  });

  // Assert
  expect(report.summary).toContain("Across 2 scans");
  expect(report.summary).toContain("0 A/AA and 2 AAA violations in standard mode");
  expect(report.summary).toContain("1 A/AA and 0 AAA violations in higher contrast mode");
  expect(report.markdown).toContain("Incomplete checks require manual review.");
});

it("counts the measured Project 11 programs independently of optimization runs", () => {
  // Arrange
  const timings = { search: 0.01, click: 23, preview: 18 };
  const rows = [
    { ...timings, suite: "Project 11", program: "Seven" },
    { ...timings, suite: "Project 11", program: "Average" },
    { ...timings, suite: "OptimizationChain", program: "OptimizationChain (on)" },
    { ...timings, suite: "OptimizationChain", program: "OptimizationChain (off)" },
  ];

  // Act
  const report = benchmarkReport({ ...run, rows, samples: 30 }, undefined);

  // Assert
  expect(report.summary).toContain("4 configurations");
  expect(report.markdown).toContain("2 Project 11 programs");
  expect(report.markdown).toContain("95th percentile of the per-fragment medians");
});

it("keeps a failed measurement visible alongside a successful tree benchmark", () => {
  // Arrange
  const project = { ...run, source: "Highlight timings", failedTask: true };
  const trees = { ...run, rows: [["Deep tree", "Project rows", "2.5"]] };

  // Act
  const report = benchmarkReport(project, trees);

  // Assert
  expect(report.status).toBe("Failed");
  expect(report.markdown).toContain("Highlight timings · 10:00:00 UTC · Failed");
  expect(report.markdown).toContain("Deep tree");
  expect(report.markdown).not.toContain("Click p95");
  expect(report.markdown?.match(/^## .+$/gm)).toEqual([
    "## Results",
    "## Scope and limits",
    "## Run and evidence",
  ]);
});
