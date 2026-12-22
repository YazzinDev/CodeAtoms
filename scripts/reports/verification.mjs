import { document, number, read, table } from "./report.mjs";

const suites = {
  test: "Unit and integration",
  vmRuntimeTest: "VM runtime",
  hackRuntimeTest: "Hack runtime",
  jackCompilerComparisonTest: "Jack compiler comparison",
  traceEvaluationTest: "Jack traces",
};

export function testReport() {
  const runs = [
    ...Object.keys(suites).map((name) => read(`tests/backend/${name}/run.json`)),
    read("tests/frontend/run.json"),
    read("tests/browser/run.json"),
  ];
  const recorded = runs.filter(Boolean);
  const sum = (key) => recorded.reduce((count, run) => count + (run[key] ?? 0), 0);
  const passed = sum("total") - sum("failed") - sum("skipped");
  const rows = Object.values(suites)
    .concat("Frontend", "Browser")
    .map((label, index) => {
      const run = runs[index];
      if (!run?.total) {
        return [label + (run?.failedTask ? " (failed to run)" : " (no results)"), "—", "—", "—"];
      }
      return [
        run.filtered ? label + " (filtered)" : label,
        number(run.total - run.failed - run.skipped),
        run.failed,
        run.skipped,
      ];
    });
  return document(
    "Tests",
    runs,
    `${number(passed)} passed, ${number(sum("failed"))} failed, ${number(sum("skipped"))} skipped.`,
    [{ headings: ["Suite", "Passed", "Failed", "Skipped"], rows }],
    [
      "The total counts each suite once. The accessibility report covers a subset of the frontend tests.",
      "The Jack compiler comparison checks function names, return values and selected memory locations. Different instructions can produce the same results.",
    ],
    "Run `make backend-test` for the first three suites or `make backend-test-coverage` for all five. Run `make frontend-test` and `make frontend-browser-test` for the other two.",
  );
}

const metrics = [
  ["Lines", "LINE", "lines"],
  ["Branches", "BRANCH", "branches"],
  ["Methods or functions", "METHOD", "functions"],
];

function percentage(metric) {
  return metric?.total ? ((100 * metric.covered) / metric.total).toFixed(2) + "%" : "n/a";
}

export function coverageReport(backend, frontend, print = false) {
  const both =
    backend?.metrics &&
    frontend?.metrics &&
    backend.revision === frontend.revision &&
    !backend.failedTask &&
    !frontend.failedTask &&
    backend.batch &&
    backend.batch === frontend.batch;
  const rows = metrics.map(([label, java, js]) => {
    const left = backend?.metrics?.[java];
    const right = frontend?.metrics?.[js];
    const total = both
      ? { covered: left.covered + right.covered, total: left.total + right.total }
      : null;
    return { label, left, right, total };
  });
  const lines = rows[0].total;
  const summary = lines?.total
    ? `Tests reached ${number(lines.covered)} of ${number(lines.total)} measured lines (${percentage(lines)}).`
    : ["Backend", "Frontend"]
        .map(
          (label, i) =>
            label + " line coverage " + percentage(i ? rows[0].right : rows[0].left) + ".",
        )
        .join(" ");
  const coverageTable = (formatMetric) => ({
    headings: ["Metric", "Backend", "Frontend", "Combined"],
    rows: rows.map((row) => [row.label, ...[row.left, row.right, row.total].map(formatMetric)]),
  });
  if (print) {
    console.log(
      table(
        coverageTable((item) =>
          item?.total ? `${percentage(item)} (${item.covered}/${item.total})` : "n/a",
        ),
      ),
    );
  }
  return document(
    "Code coverage",
    [backend, frontend && { ...frontend, partial: frontend.partial || !both }],
    summary,
    [coverageTable(percentage)],
    [
      "Combined values use counts from the same run. Each percentage divides the sum of covered items by the sum of measured items.",
      "JaCoCo excludes the emulator, generated parsers and generated mappers. Vitest measures frontend sources. The separate browser suite contributes no coverage data.",
      backend?.mappingMissing && "Tests that require local VM-to-Hack mappings were skipped.",
    ],
    "Run `make test-coverage`. The [test report](tests.md) lists the suites.",
  );
}

export function traceReport(run, data) {
  const cases = Object.values(data?.cases ?? {});
  const passed = cases.flatMap((item) => (item.measurements ? [item.measurements] : []));
  const groups = Map.groupBy(passed, (item) => item.stage);
  const stages = [...groups, ["Total", passed]].map(([stage, group]) => {
    const fragments = group.reduce((sum, item) => sum + item.fragments, 0);
    const relations = group
      .flatMap((item) => Object.values(item.relations))
      .reduce((sum, n) => sum + n, 0);
    return [stage, group.length, number(fragments), number(relations)];
  });
  const skipped = cases.filter((item) => item.result === "Skipped").length;
  const failed = cases.filter((item) => item.result === "Failed").length;
  const outcome = [
    `${passed.length} of ${data?.expected} configurations passed the structural checks.`,
    failed && `${failed} failed.`,
    skipped && `${skipped} skipped.`,
  ]
    .filter(Boolean)
    .join(" ");
  return document(
    "Jack compilation traces",
    [run],
    data ? outcome : "The run produced no trace measurements.",
    [{ headings: ["Last stage", "Passed", "Fragments", "Relations"], rows: data ? stages : [] }],
    [
      "Counts include startup and library code in passing traces.",
      "The tests check identifiers, relation endpoints, containment, text ranges, tree structure and the order of compilation stages.",
      "Structural checks cannot determine whether a relation connects the correct fragments.",
    ],
    "Run `make backend-trace-evaluation`." + (data ? " Java " + data.java + "." : ""),
  );
}
