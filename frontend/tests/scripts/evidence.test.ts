import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { expect, it } from "vitest";
import { publishEvidence } from "../../../scripts/reports/evidence.mjs";

it("replaces a finished task's evidence without mixing screenshots from different runs", ({
  onTestFinished,
}) => {
  // Arrange
  const root = mkdtempSync(join(tmpdir(), "report-"));
  onTestFinished(() => rmSync(root, { recursive: true, force: true }));
  const output = join(root, "output");
  const published = join(root, "published");
  mkdirSync(join(output, "screenshots"), { recursive: true });
  writeFileSync(join(output, "screenshots", "current.png"), "current");
  writeFileSync(join(output, "results.json"), "[2]");
  mkdirSync(join(published, "screenshots"), { recursive: true });
  writeFileSync(join(published, "screenshots", "previous.png"), "previous");
  writeFileSync(join(published, "results.json"), "[1]");

  // Act
  publishEvidence(output, published);

  // Assert
  expect(readFileSync(join(published, "results.json"), "utf8")).toBe("[2]");
  expect(readFileSync(join(published, "screenshots", "current.png"), "utf8")).toBe("current");
  expect(existsSync(join(published, "screenshots", "previous.png"))).toBe(false);
  expect(readFileSync(join(output, "results.json"), "utf8")).toBe("[2]");
});
