import { document } from "./report.mjs";

export function accessibilityReport(run, data) {
  const tests = data?.suites.flatMap((suite) => suite.tests) ?? [];
  const scans = tests.flatMap((test) => test.evidence.scans ?? []);
  const passed = tests.filter((test) => test.state === "passed").length;
  const count = (group, level, kind) =>
    group.flatMap((scan) => scan[level][kind]).reduce((sum, rule) => sum + rule.targets.length, 0);
  const rows = [];
  const findings = [];
  const measurements = [];
  const modeNames = new Map([
    ["no-preference", "Standard"],
    ["more", "Higher contrast"],
  ]);
  for (const [mode, group] of Map.groupBy(scans, (scan) => scan.mode)) {
    const label = modeNames.get(mode) ?? mode;
    const required = count(group, "required", "flagged");
    const enhanced = count(group, "enhanced", "flagged");
    const violations =
      required + enhanced === 0
        ? "no violations"
        : `${required} A/AA and ${enhanced} AAA ${enhanced === 1 ? "violation" : "violations"}`;
    findings.push(`${violations} in ${label.toLowerCase()} mode`);
    rows.push([
      label,
      required,
      count(group, "required", "incomplete"),
      enhanced,
      count(group, "enhanced", "incomplete"),
    ]);
    const samples = group
      .flatMap((scan) => scan.samples)
      .filter((sample) => !sample.estimateOnly && sample.minimum !== null);
    if (samples.length) {
      measurements.push([
        label,
        samples.length,
        samples.filter((sample) => sample.minimum < 4.5).length,
        samples.filter((sample) => sample.minimum < 7).length,
      ]);
    }
  }
  const summary = tests.length
    ? `${passed} of ${tests.length} tests passed.`
    : "No test results recorded.";
  return document(
    "Accessibility",
    [run],
    summary +
      (scans.length
        ? ` Across ${scans.length} ${scans.length === 1 ? "scan" : "scans"}, axe reported ${new Intl.ListFormat("en").format(findings)}.`
        : " No scans recorded."),
    [
      {
        title: "axe checks",
        headings: [
          "Mode",
          "A/AA violations",
          "A/AA incomplete",
          "AAA violations",
          "AAA incomplete",
        ],
        rows,
      },
      {
        title: "Text contrast in screenshots",
        headings: ["Mode", "Measured", "Below 4.5 to 1", "Below 7 to 1"],
        rows: measurements,
      },
    ],
    [
      "axe counts element checks. The same element can appear in several views. Incomplete checks require manual review.",
      "Screenshot measurements exclude estimates and do not change the axe counts.",
      "The tests check contrast, keyboard navigation and the browser’s accessibility tree. They do not capture screen reader speech or establish WCAG conformance.",
    ],
    "Run `make frontend-accessibility`." +
      (data ? ` ${data.environment.browser} · axe-core ${data.environment.axe}.` : ""),
  );
}

export function benchmarkReport(project, trees) {
  const programs = project?.rows ?? [];
  const timings = programs.map((row) => row.click);
  const project11Count = programs.filter((row) => row.suite === "Project 11").length;
  const summary = timings.length
    ? `Click times at the 95th percentile ranged from ${Math.min(...timings).toFixed(1)} to ${Math.max(...timings).toFixed(1)} ms across ${timings.length} configurations.`
    : trees?.rows?.length
      ? `Measured ${trees.rows.length} tree operations.`
      : "No timings recorded.";
  return document(
    "Benchmarks",
    [project, trees],
    summary,
    [
      {
        title: "Highlight timings",
        headings: ["Program", "Search p95 (µs)", "Click p95 (ms)", "Preview p95 (ms)"],
        rows: programs.map((row) => [
          row.program,
          (row.search * 1000).toFixed(1),
          row.click.toFixed(1),
          row.preview.toFixed(1),
        ]),
      },
      {
        title: "Tree operations",
        headings: ["Input", "Operation", "Mean time (µs)"],
        rows: trees?.rows ?? [],
        textColumns: 2,
      },
    ],
    [
      programs.length &&
        "Each fragment is measured three times. Search p95 is the 95th percentile of the per-fragment medians.",
      programs.length &&
        `Each configuration covers ${project.samples} clicks and as many pointer movements. A click confirms a visible preview. Timing ends at the first recorded frame where at least 90% of sampled pixels match in every affected panel. Recording can miss frames.`,
      [
        programs.length && "Compilation and loading finish before timing starts.",
        project11Count &&
          `The benchmark runs ${project11Count} Project 11 ${project11Count === 1 ? "program" : "programs"} without optimizations.`,
        programs.some((row) => row.suite === "OptimizationChain") &&
          "OptimizationChain runs with optimizations off and on.",
      ]
        .filter(Boolean)
        .join(" "),
      "The tree benchmark measures row projection and highlight lookup outside the browser.",
    ],
    "Run `make frontend-benchmark` with local VM-to-Hack mappings. Run `make frontend-tree-benchmark` for tree operations.",
  );
}
