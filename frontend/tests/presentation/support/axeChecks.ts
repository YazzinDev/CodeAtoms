import type { Page } from "playwright-core";
import type { TestContext } from "vitest";
import assert from "node:assert/strict";
import axe from "axe-core";
import { measureText, type TextCaptures } from "./contrastSamples";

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

/** Waits for the explorer to apply the system preference before measuring colors. */
export async function setSystemContrast(page: Page, mode: ContrastMode) {
  await page.emulateMedia({ contrast: mode });
  await page.locator("html[data-high-contrast]").waitFor({
    state: mode === "more" ? "attached" : "detached",
  });
}

// These standard theme pairs target AA and remain visible in the AAA report.
function standardContrastComponent(pair: string, selectedChoice: boolean) {
  if (selectedChoice && pair === "#006ab3 on #ebf3f9") {
    return "Selected dropdown item";
  }
  return pair === "#ffffff on #006ab3" ? "Primary button" : undefined;
}

async function runRules(page: Page, ruleIds: string[], mode: ContrastMode, selector?: string) {
  const options = { rules: ruleIds, scope: selector };
  const scan = await page.evaluate(async ({ rules, scope }) => {
    await document.fonts.ready;
    const result = await window.axe.run(scope ?? document, {
      runOnly: { type: "rule", values: rules },
    });
    const failures = result.violations.flatMap((rule) =>
      rule.nodes.map((node) => {
        const colors = node.any.find((check) => check.id === rule.id)?.data;
        const selectedChoice =
          rule.id === "color-contrast-enhanced" &&
          typeof node.target[0] === "string" &&
          document
            .querySelector(node.target[0])
            ?.matches('.ui-dropdown__row[aria-pressed="true"]') === true;
        return {
          rule: rule.id,
          selectedChoice,
          pair: colors?.fgColor && colors?.bgColor ? `${colors.fgColor} on ${colors.bgColor}` : "",
          ratio: colors?.contrastRatio as number | null | undefined,
          selector: node.target.join(" "),
          reason: node.failureSummary ?? rule.help,
          helpUrl: rule.helpUrl,
        };
      }),
    );
    const incomplete = result.incomplete.map((rule) => ({
      rule: rule.id,
      targets: rule.nodes.map((node) => {
        const data = node.any.find((check) => check.id === rule.id)?.data;
        return {
          selector: node.target.join(" "),
          reason: node.failureSummary,
          messageKey: data?.messageKey as string | undefined,
          pair: data?.fgColor && data?.bgColor ? `${data.fgColor} on ${data.bgColor}` : "",
          ratio: data?.contrastRatio as number | null | undefined,
        };
      }),
    }));
    // A passing enhanced check can carry a null ratio for the same target as an incomplete AA check.
    const unmeasuredPasses = result.passes
      .filter((rule) => rule.id === "color-contrast-enhanced")
      .flatMap((rule) => rule.nodes)
      .filter((node) => node.any.some((check) => check.data?.contrastRatio === null))
      .map((node) => node.target.join(" "));
    return {
      failures,
      incomplete,
      unmeasuredPasses,
      passed: result.passes.map((rule) => rule.id),
      inapplicable: result.inapplicable.map((rule) => rule.id),
      flagged: result.violations.map((rule) => ({
        rule: rule.id,
        targets: rule.nodes.map((node) => node.target.join(" ")),
      })),
    };
  }, options);
  const { failures: failedNodes, ...findings } = scan;
  const violations = [];
  const known = [];
  for (const { selectedChoice, ...failure } of failedNodes) {
    const component = standardContrastComponent(failure.pair, selectedChoice);
    // Enhanced contrast remains mandatory for every color pair in higher contrast mode.
    if (mode === "no-preference" && failure.rule === "color-contrast-enhanced" && component) {
      known.push({
        component,
        selector: failure.selector,
        pair: failure.pair,
        ratio: failure.ratio,
      });
    } else {
      violations.push(failure);
    }
  }
  return { ...findings, violations, known };
}

async function recordScan(page: Page, scan: Omit<Scan, "samples">): Promise<Scan> {
  const targets = scan.required.incomplete
    .filter((item) => item.rule === "color-contrast")
    .flatMap((item) => item.targets);
  // Only scans with unresolved text need a pair of screenshots.
  if (!targets.length) {
    return { ...scan, samples: [] };
  }
  const name = scan.view.toLowerCase().replace(/[^a-z0-9]+/g, "-");
  const prefix = `${name}-${scan.width}-${scan.mode}`;
  const captures = { visible: prefix + ".png", background: prefix + "-background.png" };
  const selectors = targets.map((target) => target.selector);
  // The clipped diagnostic rows and command group labels fit in one scrolled viewport.
  const clipped = targets.filter((target) => target.messageKey === "elmPartiallyObscured");
  const center = clipped[Math.floor(clipped.length / 2)];
  const measured = await measureText(page, selectors, captures, center?.selector);
  // The temporary compilation tint blends both colors. The CSS foreground alone is an estimate.
  const samples = measured.map((sample, index) => ({
    ...sample,
    estimateOnly:
      scan.view === "Compilation in progress" &&
      scan.mode === "no-preference" &&
      targets[index].messageKey === "pseudoContent",
  }));
  return { ...scan, samples, captures };
}

function measurementFailures(scan: Scan) {
  const threshold = scan.mode === "more" ? 7 : 4.5;
  return scan.samples
    .filter(
      (sample) => !sample.estimateOnly && (sample.minimum === null || sample.minimum < threshold),
    )
    .map(
      (sample) =>
        `${scan.mode} ${sample.selector}: ${sample.minimum ?? "unmeasured"} (expected ${threshold}:1)`,
    );
}

/** Scan the whole page or a visible overlay whose underlying controls are tested separately. */
export async function checkAccessibility(
  page: Page,
  task: TestContext["task"],
  view: string,
  scope?: string,
) {
  await page.addScriptTag({ content: axe.source });
  // A test can visit several views, such as the command picker and mapping help.
  const scans = (task.meta as { scans?: Scan[] }).scans ?? [];
  const failures: string[] = [];
  // Only the report run collects screenshots and raw rule outcomes.
  if (collectEvidence) {
    Object.assign(task.meta, { scans, browser: page.context().browser()?.version() });
  }
  for (const mode of ["no-preference", "more"] as const) {
    const width = page.viewportSize()!.width;
    await setSystemContrast(page, mode);
    const required = await runRules(page, requiredRules, mode, scope);
    const enhanced = await runRules(page, enhancedRules, mode, scope);
    const incomplete = [...required.incomplete, ...enhanced.incomplete];

    // Regular test runs expose findings in the console instead of the generated report.
    if (collectEvidence) {
      const scan = await recordScan(page, { view, width, mode, required, enhanced });
      scans.push(scan);
      failures.push(...measurementFailures(scan));
    } else if (incomplete.length || enhanced.known.length) {
      console.info(
        "axe",
        mode,
        JSON.stringify({ incomplete, knownContrastFindings: enhanced.known.length }),
      );
    }
    for (const violation of [...required.violations, ...enhanced.violations]) {
      failures.push(
        [mode, violation.rule, violation.selector, violation.reason, violation.helpUrl].join("\n"),
      );
    }
  }
  // A finding in the standard theme must not prevent the higher contrast scan.
  assert.equal(failures.length, 0, failures.join("\n\n"));
}

type Findings = Awaited<ReturnType<typeof runRules>>;
export interface Scan {
  view: string;
  width: number;
  mode: ContrastMode;
  required: Findings;
  enhanced: Findings;
  captures?: TextCaptures;
  samples: Array<Awaited<ReturnType<typeof measureText>>[number] & { estimateOnly?: boolean }>;
}
