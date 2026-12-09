import { contrast, type Color } from "../../support/colorContrast";
import type { Locator, Page } from "playwright-core";
import assert from "node:assert/strict";
import { describe, it } from "vitest";
import axe from "axe-core";
import { loadCompilation, useExplorerBrowser } from "../../support/explorerBrowser";

declare global {
  interface Window {
    axe: typeof axe;
  }
}

function rgbColor(value: string): Color {
  const channels = value.match(/^rgb\((\d+), (\d+), (\d+)\)$/);
  assert.ok(channels, "Expected an opaque RGB color, got " + value);
  return [Number(channels[1]) / 255, Number(channels[2]) / 255, Number(channels[3]) / 255];
}

async function expectBox(marker: Locator, background: string) {
  assert.deepEqual(
    await marker.evaluate((element) => {
      const style = getComputedStyle(element);
      return [style.backgroundColor, style.outlineColor, style.outlineStyle, style.outlineWidth];
    }),
    [background, "rgb(0, 0, 0)", "solid", "1px"],
  );
}

/** A browser text backplate can cover a marker even when its computed color is correct. */
async function expectPaintedMarker(panel: Locator, selector: string) {
  const page = panel.page();
  const marker = panel.locator(selector + ":visible").first();
  await marker.waitFor();
  await page.evaluate(() => document.fonts.ready);
  const clip = await marker.boundingBox();
  assert.ok(clip);
  const painted = await page.screenshot({ clip, animations: "disabled" });
  const hidden = await page.screenshot({
    clip,
    animations: "disabled",
    style: selector + " { visibility: hidden !important }",
  });
  assert.ok(!painted.equals(hidden), selector + " does not change the rendered pixels");
}

async function expectChangeColors(
  panel: Locator,
  side: "before" | "after",
  background: string,
  foreground: string,
) {
  const change = ".optimization-change--" + side;
  for (const surface of [".cm-layer", ".tree-highlight-layer"]) {
    await expectBox(panel.locator(surface + " " + change + ":visible").first(), background);
  }
  for (const text of [
    ".cm-content " + change + "-text",
    change + "-text .representation-tree__label",
  ]) {
    const label = panel.locator(text + ":visible").first();
    assert.equal(await label.evaluate((element) => getComputedStyle(element).color), foreground);
  }
  await expectPaintedMarker(panel, ".cm-layer " + change);
}

async function checkAccessibility(page: Page) {
  await page.addScriptTag({ content: axe.source });
  const violations = await page.evaluate(async () => {
    await document.fonts.ready;
    const result = await window.axe.run(document, {
      runOnly: { type: "tag", values: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"] },
    });
    return result.violations.flatMap((rule) =>
      rule.nodes.map((node) =>
        [rule.id, node.target.join(" "), node.failureSummary, rule.helpUrl].join("\n"),
      ),
    );
  });
  assert.equal(violations.length, 0, violations.join("\n\n"));
}

describe("Explorer accessibility in Chromium", { timeout: 60000 }, () => {
  const openExplorer = useExplorerBrowser("accessibility");

  it("marks the folded operator's VM context with a dashed outline", async () => {
    const page = await openExplorer();
    await loadCompilation(page, "two-files");
    await page.getByRole("tab", { name: "Helper.jack", exact: true }).click();
    await page
      .getByRole("application", { name: "Jack", exact: true })
      .getByText("+", { exact: true })
      .click();
    const vm = page.getByRole("application", { name: "VM", exact: true });
    const marker = vm.locator(".fragment-contextual").first();
    await marker.waitFor();
    assert.equal(
      await marker.evaluate((element) => getComputedStyle(element).outlineStyle),
      "dashed",
    );
    assert.equal(await vm.locator(".fragment-highlight").count(), 0);
    assert.equal(await page.getByRole("tabpanel").getByRole("textbox").count(), 0);
    await page.emulateMedia({ contrast: "more" });
    assert.equal(
      await marker.evaluate((element) => getComputedStyle(element).outlineColor),
      "rgb(207, 73, 0)",
    );
    await expectBox(
      page.locator(".cm-layer .fragment-highlight:visible").first(),
      "rgb(255, 221, 0)",
    );
  });

  it("keeps code from other files readable on the editor background", async () => {
    const page = await openExplorer();
    await loadCompilation(page, "two-files");
    await page.getByRole("tab", { name: "Helper.jack", exact: true }).click();
    const instruction = page
      .getByRole("application", { name: "Hack" })
      .getByText("(Main.compute)", { exact: true })
      .first();
    assert.equal(
      await instruction.evaluate((element) => getComputedStyle(element).fontStyle),
      "italic",
    );
    const [foreground, background] = await instruction.evaluate((element) => {
      let surface = element;
      // Transparent wrappers expose the editor surface underneath.
      while (getComputedStyle(surface).backgroundColor === "rgba(0, 0, 0, 0)") {
        surface = surface.parentElement!;
      }
      return [getComputedStyle(element).color, getComputedStyle(surface).backgroundColor];
    });
    const ratio = contrast(rgbColor(foreground), rgbColor(background));
    assert.ok(ratio >= 4.5, `Other-file code needs 4.5:1 contrast, measured ${ratio}:1`);
  });

  it("keeps other-file text unchanged on hover and darkens it only on selection", async () => {
    const page = await openExplorer();
    await loadCompilation(page, "two-files");
    await page.getByRole("tab", { name: "Helper.jack", exact: true }).click();
    const hack = page.getByRole("application", { name: "Hack" });
    const instruction = hack.getByText("(Main.compute)", { exact: true }).first();
    const color = () => instruction.evaluate((element) => getComputedStyle(element).color);
    const muted = "rgb(102, 109, 121)";
    assert.equal(await color(), muted);
    await instruction.hover();
    const preview = hack.locator(".cm-layer .fragment-preview").first();
    await preview.waitFor();
    assert.equal(
      await preview.evaluate((element) => getComputedStyle(element).backgroundColor),
      "rgba(253, 230, 138, 0.5)",
    );
    assert.equal(await color(), muted);

    // Selecting shared output can open its source file. Return to the other file with the selection intact.
    await instruction.click();
    await page.getByRole("tab", { name: "Helper.jack", exact: true }).click();
    await hack.locator(".cm-layer .fragment-highlight").first().waitFor();
    assert.equal(await color(), "rgb(92, 100, 112)");
    await page.keyboard.press("Escape");
    await hack.locator(".cm-layer .fragment-highlight").first().waitFor({ state: "hidden" });
    assert.equal(await color(), muted);
  });

  for (const colorScheme of ["light", "dark"] as const) {
    it(
      "paints readable changes in text and trees with " + colorScheme + " forced colors",
      async () => {
        const page = await openExplorer();
        await page.emulateMedia({ forcedColors: "active", colorScheme });
        await loadCompilation(page, "optimization-control-flow");
        await page.getByRole("tab", { name: "Optimizations: Main.jack" }).click();
        await page.getByRole("option", { name: /2\. Constant Propagation/ }).click();
        const panel = page.getByRole("tabpanel");
        await expectChangeColors(panel, "before", "rgb(196, 0, 0)", "rgb(255, 255, 255)");
        await expectChangeColors(panel, "after", "rgb(0, 232, 107)", "rgb(0, 0, 0)");

        // Selecting a changed variable keeps both the change and the selection visible.
        await panel
          .locator(".cm-content .optimization-change--before-text:visible")
          .first()
          .click();
        const overlap = panel
          .locator(
            ".optimization-change--before-text .fragment-direct-text:visible, .fragment-direct-text .optimization-change--before-text:visible",
          )
          .first();
        assert.deepEqual(
          await overlap.evaluate((element) => {
            const style = getComputedStyle(element);
            return [style.color, style.textDecorationLine, style.textDecorationStyle];
          }),
          ["rgb(255, 255, 255)", "underline", "double"],
        );
      },
    );
  }

  it("renders a visible removal marker with forced colors", async () => {
    const page = await openExplorer();
    await page.emulateMedia({ forcedColors: "active" });
    await loadCompilation(page, "optimization-control-flow");
    await page.getByRole("tab", { name: "Optimizations: Main.jack" }).click();
    await page.getByRole("option", { name: /3\. Dead Assignment Elimination/ }).click();
    const selector = ".tree-highlight-layer__region.optimization-change--before";
    await expectPaintedMarker(page.getByRole("tabpanel"), selector);
  });

  for (const width of [320, 768, 1440]) {
    it("checks the initial explorer at " + width + " CSS pixels", async () => {
      await checkAccessibility(await openExplorer(width));
    });
    it("checks the optimization comparison at " + width + " CSS pixels", async () => {
      const page = await openExplorer(width);
      await loadCompilation(page, "optimization-control-flow");
      await page.getByRole("tab", { name: "Optimizations: Main.jack" }).click();
      await page.getByRole("listbox", { name: "Optimization steps" }).waitFor();
      await checkAccessibility(page);
    });
  }

  it("checks the mapping editor", async () => {
    const page = await openExplorer();
    await page.getByRole("button", { name: "Mappings" }).click();
    await page.getByRole("textbox", { name: "Hack template for add" }).waitFor();
    await checkAccessibility(page);
  });

  it("checks shared machine output and source tabs", async () => {
    const page = await openExplorer();
    await loadCompilation(page, "two-files");
    await page.getByRole("application", { name: "Binary" }).waitFor();
    await checkAccessibility(page);
  });

  it("checks a selection across Pascal, the parse tree and Jasmin", async () => {
    const page = await openExplorer();
    await loadCompilation(page, "pascal-selection");
    await page.getByRole("application", { name: "Pascal" }).getByText("+", { exact: true }).click();
    await page
      .getByRole("application", { name: "Jasmin" })
      .locator(".fragment-highlight")
      .first()
      .waitFor();
    await checkAccessibility(page);
  });
});
