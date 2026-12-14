import type { Page } from "playwright-core";
import type { TestContext } from "vitest";
import assert from "node:assert/strict";
import axe from "axe-core";
import { measureText } from "./contrastSamples";

export const collectEvidence = import.meta.env.MODE === "accessibility";

declare global {
  interface Window {
    axe: typeof axe;
  }
}

// Explicit IDs include matching rules that axe disables in tag-based runs.
const requiredRules = axe
  .getRules(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"])
  .map((rule) => rule.ruleId);
const enhancedRules = axe.getRules(["wcag2aaa"]).map((rule) => rule.ruleId);

type ContrastMode = "no-preference" | "more";

// The standard theme targets AA for the primary button, inactive tabs and line numbers.
const standardPairs = new Set(["#ffffff on #006ab3", "#475569 on #e2e8f0", "#6c6c6c on #f5f5f5"]);

async function runRules(page: Page, ruleIds: string[], mode: ContrastMode) {
  const { failures: failedNodes, ...findings } = await page.evaluate(async (rules) => {
    await document.fonts.ready;
    const result = await window.axe.run(document, { runOnly: { type: "rule", values: rules } });
    const failures = result.violations.flatMap((rule) =>
      rule.nodes.map((node) => {
        const colors = node.any.find((check) => check.id === "color-contrast-enhanced")?.data;
        return {
          rule: rule.id,
          pair: colors ? `${colors.fgColor} on ${colors.bgColor}` : "",
          message: [rule.id, node.target.join(" "), node.failureSummary, rule.helpUrl].join("\n"),
        };
      }),
    );
    const incomplete = result.incomplete.map((rule) => ({
      rule: rule.id,
      targets: rule.nodes.map((node) => ({
        selector: node.target.join(" "),
        reason: node.failureSummary,
      })),
    }));
    return {
      failures,
      incomplete,
      passed: result.passes.map((rule) => rule.id),
      inapplicable: result.inapplicable.map((rule) => rule.id),
      flagged: result.violations.map((rule) => ({
        rule: rule.id,
        targets: rule.nodes.map((node) => node.target.join(" ")),
      })),
    };
  }, ruleIds);
  const violations: string[] = [];
  const known: string[] = [];
  for (const failure of failedNodes) {
    // Enhanced contrast remains mandatory for every color pair in higher contrast mode.
    if (
      mode === "no-preference" &&
      failure.rule === "color-contrast-enhanced" &&
      standardPairs.has(failure.pair)
    ) {
      known.push(failure.pair);
    } else {
      violations.push(failure.message);
    }
  }
  return { ...findings, violations, known };
}

async function recordScan(page: Page, scans: Scan[], scan: Omit<Scan, "samples">) {
  const selectors = scan.required.incomplete
    .filter((item) => item.rule === "color-contrast")
    .flatMap((item) => item.targets.map((target) => target.selector));
  const samples = await measureText(page, selectors);
  scans.push({ ...scan, samples });
  // Record the measurements before checking them so failures appear in the report.
  const threshold = scan.mode === "more" ? 7 : 4.5;
  for (const sample of samples) {
    assert.ok(
      sample.minimum !== null && sample.minimum >= threshold,
      `${sample.selector}: ${sample.minimum} (expected ${threshold}:1)`,
    );
  }
}

export async function checkAccessibility(page: Page, task: TestContext["task"], view: string) {
  await page.addScriptTag({ content: axe.source });
  const scans: Scan[] = [];
  // Only the report run collects screenshots and raw rule outcomes.
  if (collectEvidence) {
    Object.assign(task.meta, { scans, browser: page.context().browser()?.version() });
  }
  for (const mode of ["no-preference", "more"] as const) {
    const width = page.viewportSize()!.width;
    await page.emulateMedia({ contrast: mode });
    const required = await runRules(page, requiredRules, mode);
    const enhanced = await runRules(page, enhancedRules, mode);
    const incomplete = [...required.incomplete, ...enhanced.incomplete];

    // Regular test runs expose findings in the console instead of the generated report.
    if (collectEvidence) {
      await recordScan(page, scans, { view, width, mode, required, enhanced });
    } else if (incomplete.length || enhanced.known.length) {
      console.info(
        "axe",
        mode,
        JSON.stringify({ incomplete, knownContrastFindings: enhanced.known.length }),
      );
    }
    const violations = [...required.violations, ...enhanced.violations];
    assert.equal(violations.length, 0, violations.join("\n\n"));
  }
}

type Findings = Awaited<ReturnType<typeof runRules>>;
export interface Scan {
  view: string;
  width: number;
  mode: ContrastMode;
  required: Findings;
  enhanced: Findings;
  samples: Awaited<ReturnType<typeof measureText>>;
}
