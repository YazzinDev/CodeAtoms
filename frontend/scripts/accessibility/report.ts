import type { Scan } from "../../tests/presentation/support/axeChecks";
import type { Outline } from "../../tests/presentation/support/contrastSamples";
import { contrastAppendix, contrastSummary, displayRatio } from "./contrastEvidence";

interface Route {
  scenario: string;
  width: number;
  height: number;
  names: readonly string[];
}

export interface Evidence {
  scans?: Scan[];
  browser?: string;
  routes?: Route[];
  announcement?: string;
  outlines?: Outline[];
  image?: string;
}

interface Report {
  complete: boolean;
  environment: Record<string, string>;
  suites: { file: string; tests: { state: string; name: string }[] }[];
  scans: Scan[];
  outlines: Outline[];
  routes: Route[];
  images: string[];
  announcement?: string;
}

function countTargets(rules: { targets: unknown[] }[]) {
  return rules.reduce((sum, rule) => sum + rule.targets.length, 0);
}

// Each state must be present at its specified widths in both contrast modes.
const scanWidths: Record<string, number[]> = {
  "AddOne.jack": [320, 768, 1440],
  "Optimization comparison": [320, 768, 1440],
  "Mapping editor": [320, 768, 1440],
  "Keyboard shortcuts": [1440],
  "Two Jack files": [1440],
  "Other-file code in Helper.jack": [1440],
  "Pascal selection": [1440],
  "Compiler selection": [1440],
  "Example selection": [1440],
  "Optimization settings": [1440],
  "Compact header menu": [320],
  "Representation selection": [320],
  "Compilation in progress": [1440],
  "Compilation error": [1440],
  "Compilation warning": [1440],
  "Mapping draft": [1440],
  "Hack comment in mapping editor": [1440],
  "Mapping validation passed": [1440],
  "Mapping validation failed": [1440],
  "Delete mappings": [1440],
  "Replace mappings": [1440],
  "Editor search": [1440],
  "Editor go to line": [1440],
};

export function coversScanPlan(scans: Pick<Scan, "view" | "width" | "mode">[]) {
  const expected = Object.entries(scanWidths).flatMap(([view, widths]) =>
    widths.flatMap((width) => [
      view + " " + width + " no-preference",
      view + " " + width + " more",
    ]),
  );
  const actual = new Set(scans.map((scan) => `${scan.view} ${scan.width} ${scan.mode}`));
  return scans.length === expected.length && expected.every((key) => actual.has(key));
}

function summarize(scans: Scan[]) {
  const samples = scans.flatMap((scan) => scan.samples);
  const measured = samples.flatMap((sample) =>
    sample.estimateOnly || sample.minimum === null ? [] : [sample.minimum],
  );
  return {
    required: scans.reduce((sum, scan) => sum + countTargets(scan.required.flagged), 0),
    open: scans.reduce((sum, scan) => sum + countTargets(scan.required.incomplete), 0),
    enhanced: scans.reduce((sum, scan) => sum + countTargets(scan.enhanced.flagged), 0),
    enhancedOpen: scans.reduce((sum, scan) => sum + countTargets(scan.enhanced.incomplete), 0),
    measured: measured.length,
    minimum: measured.length ? displayRatio(Math.min(...measured)) : "n/a",
  };
}

function scanRow(name: string, scans: Scan[]) {
  const result = summarize(scans);
  return `| ${name} | ${result.required} | ${result.open} | ${result.enhanced} | ${result.enhancedOpen} | ${result.measured} | ${result.minimum} |`;
}

function ruleCount(scans: Scan[], group: "required" | "enhanced") {
  const rules = scans.map((scan) => scan[group]);
  const ids = new Set(
    rules.flatMap((rule) => [
      ...rule.passed,
      ...rule.inapplicable,
      ...rule.flagged.map((finding) => finding.rule),
      ...rule.incomplete.map((finding) => finding.rule),
    ]),
  );
  return ids.size;
}

function contrastTable(scans: Scan[], mode: Scan["mode"]) {
  const group = scans.filter((scan) => scan.mode === mode);
  // Missing data must not be reported as a measured mode with zero violations.
  if (!group.length) {
    return [];
  }
  const label = mode === "more" ? "Higher contrast" : "Standard";
  return [
    "### " + label,
    "",
    "| View and width in CSS pixels | A/AA violations | A/AA incomplete | AAA violations | AAA incomplete | Remeasured | Min ratio to 1 |",
    "| --- | ---: | ---: | ---: | ---: | ---: | ---: |",
    ...group.map((scan) => scanRow(`${scan.view} · ${scan.width}`, [scan])),
    scanRow("**" + label + "**", group),
    "",
    ...contrastSummary(group),
  ];
}

export function formatReport(report: Report) {
  const { environment: env, scans, routes } = report;
  const tests = report.suites.flatMap((suite) => suite.tests);
  const passed = tests.filter((test) => test.state === "passed").length;
  const status = report.complete
    ? "Completed"
    : coversScanPlan(scans)
      ? "All axe scans recorded, test run unsuccessful"
      : "Incomplete run";
  const lines = [
    "# Compiler Explorer accessibility",
    "",
    `**${status}.** ${passed} of ${tests.length} tests passed. The run covered ${scans.length} combinations of view, width and contrast mode. The checks cover selected tasks from section 6.4.3. They cannot establish WCAG conformance.`,
    "",
    "## WCAG 2.2 checks",
    "",
    `axe-core reported results for ${ruleCount(scans, "required")} A/AA rules and ${ruleCount(scans, "enhanced")} AAA rules, including inapplicable rules. Counts refer to element checks and can repeat across states. Known standard text contrasts remain in the AAA violations even when the tests pass.`,
    "",
    "The tables use WCAG criterion numbers from axe rule tags. A rule can relate to several criteria without proving a failure of each one. Incomplete checks require review. The separate text measurements compare normal text with 4.5 to 1 for 1.4.3 (AA) and 7 to 1 for 1.4.6 (AAA).",
    "",
    ...contrastTable(scans, "no-preference"),
    ...contrastTable(scans, "more"),
    "Each view is 900 CSS pixels high. Higher contrast uses prefers-contrast: more. The browser requests reduced motion. Compilation and validation responses are simulated.",
    "",
    "The minimum ratio column covers only remeasured A/AA text checks. Two screenshots with and without visible text identify the backgrounds under the glyphs. Clipped list entries are scrolled into view for these captures. The temporary compilation tint affects both foreground and background. Its estimates remain in the appendix and are excluded from measured totals, minima and test verdicts. Other unmeasurable text and ratios below 4.5 in standard mode or 7 in higher contrast fail the test independently of axe.",
    "",
    "## Keyboard and responsive layout",
    "",
    "Checks cover file tabs, fragment selection, extension and clearing, Tab and Shift+Tab between fragments, step and command lists, and leaving the mapping editor with Escape then Tab. Compilation fixtures and a simulated validation failure isolate the interface from the backend.",
    "",
    "| Viewport | Fixture | Views reached with fragment focus |",
    "| --- | --- | --- |",
    ...routes.map(
      (route) =>
        `| ${route.width} × ${route.height} | ${route.scenario} | ${route.names.join(" → ")} |`,
    ),
    "",
    "## Visual and screen reader checks",
    "",
    "Standard outline contrast against the enclosing surface, minimum 3 to 1. " +
      report.outlines.map((item) => item.name + " " + item.ratio.toFixed(2)).join(", ") +
      ".",
    "",
    "Inspect the grayscale captures for solid versus dashed outlines and hatched versus plain changes. " +
      report.images.map((image) => `[${image}](accessibility/${image})`).join(" · "),
    "",
    report.announcement
      ? `The browser accessibility tree exposed \`${report.announcement}\` in the optimized AST. The test does not capture screen reader speech.`
      : "No accessibility tree sample was recorded.",
    "",
    "## Reproduction",
    "",
    "Run `make frontend-accessibility` at the repository root after `make setup`. Use Edge on Windows or Playwright Chromium on Linux.",
    "",
    `${env.date} · Git ${env.revision} · ${env.os} · Node ${env.node} · ${env.browser} · Playwright ${env.playwright} · Vitest ${env.vitest} · axe-core ${env.axe}`,
    "",
    "[Test names, outcomes, rule IDs, selectors, color samples and environment](accessibility/results.json)",
    "",
    ...report.suites.map(
      (suite) =>
        `- \`${suite.file}\` (${suite.tests.filter((test) => test.state === "passed").length}/${suite.tests.length})`,
    ),
    "",
    ...contrastAppendix(scans),
  ];
  return lines.join("\n");
}
