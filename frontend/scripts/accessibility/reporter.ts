import { execFileSync } from "node:child_process";
import { mkdir, rm, writeFile } from "node:fs/promises";
import { createRequire } from "node:module";
import { release } from "node:os";
import axe from "axe-core";
import type { Reporter, TestModule, TestRunEndReason } from "vitest/node";
import { formatReport, type Evidence } from "./report";

const reportPath = "build/accessibility.md";
const requirePackage = createRequire(import.meta.url);

function revision() {
  try {
    const git = (...args: string[]) =>
      execFileSync("git", args, { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] }).trim();
    return (
      git("rev-parse", "--short", "HEAD") +
      (git("status", "--porcelain", "--", ".", "../Makefile") ? " (local changes)" : "")
    );
  } catch {
    return "unavailable";
  }
}

function testEnvironment(browser: string | undefined) {
  return {
    revision: revision(),
    date: new Date().toISOString(),
    os: process.platform + " " + release(),
    node: process.version,
    browser: (process.platform === "win32" ? "Edge " : "Chromium ") + (browser ?? "unavailable"),
    playwright: requirePackage("playwright-core/package.json").version,
    vitest: requirePackage("vitest/package.json").version,
    axe: axe.version,
  };
}

function collectSuites(modules: readonly TestModule[]) {
  return modules.map((module) => ({
    file: module.relativeModuleId,
    tests: Array.from(module.children.allTests(), (test) => ({
      name: test.name,
      state: test.result().state,
      evidence: test.meta() as Evidence,
    })),
  }));
}

function collectMeasurements(suites: ReturnType<typeof collectSuites>) {
  const tests = suites.flatMap((suite) => suite.tests);
  const evidence = tests.map((test) => test.evidence);
  const scans = evidence.flatMap((item) => item.scans ?? []);
  const outlines = evidence.flatMap((item) => item.outlines ?? []);
  const routes = evidence.flatMap((item) => item.routes ?? []);
  const images = evidence.flatMap((item) => (item.image ? [item.image] : []));
  const announcement = evidence.find((item) => item.announcement)?.announcement;
  const browser = evidence.find((item) => item.browser)?.browser;
  return { scans, outlines, routes, images, announcement, browser };
}

function coversEvaluation({
  scans,
  routes,
  images,
  outlines,
  announcement,
  browser,
}: ReturnType<typeof collectMeasurements>) {
  // Each of the ten views needs a scan in both modes. Repeated views do not fill gaps.
  const states = (mode: string) =>
    new Set(scans.filter((scan) => scan.mode === mode).map((scan) => scan.view + " " + scan.width));
  const standard = states("no-preference");
  const enhanced = states("more");
  const keyboardRoutes = new Set(routes.map((route) => route.scenario + " " + route.width));
  // Three programs at three widths, four focus outlines and four highlight outlines.
  return (
    standard.size >= 10 &&
    enhanced.size === standard.size &&
    Array.from(standard).every((view) => enhanced.has(view)) &&
    keyboardRoutes.size >= 9 &&
    new Set(outlines.map((sample) => sample.name)).size >= 8 &&
    images.includes("relationships.png") &&
    images.includes("optimization.png") &&
    !!announcement &&
    !!browser
  );
}

/** Collect the same measurements and assertions that determine the Vitest exit status. */
export default class AccessibilityReporter implements Reporter {
  async onTestRunStart() {
    await mkdir("build/accessibility", { recursive: true });
    await rm(reportPath, { force: true });
  }

  async onTestRunEnd(
    modules: readonly TestModule[],
    errors: readonly unknown[],
    reason: TestRunEndReason,
  ) {
    const suites = collectSuites(modules);
    const measurements = collectMeasurements(suites);
    const environment = testEnvironment(measurements.browser);
    const complete =
      reason === "passed" &&
      !errors.length &&
      suites.every((suite) => suite.tests.every((test) => test.state === "passed")) &&
      coversEvaluation(measurements);
    const report = { environment, suites, ...measurements, complete };
    const results = {
      environment,
      complete,
      reason,
      errors,
      suites,
      rules: axe.getRules().map(({ ruleId, tags }) => ({ ruleId, tags })),
    };
    await writeFile("build/accessibility/results.json", JSON.stringify(results, null, 2) + "\n");
    await writeFile(reportPath, formatReport(report));
    console.log("frontend/" + reportPath);
    // A passing test run alone does not guarantee that the evidence was collected.
    if (reason === "passed" && !complete) {
      throw Error("Accessibility report is missing required measurements");
    }
  }
}
