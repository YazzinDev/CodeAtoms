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

async function expectBox(marker: Locator, background: string, outline = "rgb(0, 0, 0)") {
  assert.deepEqual(
    await marker.evaluate((element) => {
      const style = getComputedStyle(element);
      return [style.backgroundColor, style.outlineColor, style.outlineStyle, style.outlineWidth];
    }),
    [background, outline, "solid", "1px"],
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
  outline: string,
) {
  assert.ok(contrast(rgbColor(foreground), rgbColor(background)) >= 7);
  const change = ".optimization-change--" + side;
  for (const surface of [".cm-layer", ".tree-highlight-layer"]) {
    await expectBox(
      panel.locator(surface + " " + change + ":visible").first(),
      background,
      outline,
    );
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

// Explicit IDs include matching rules that axe disables in tag-based runs.
const requiredRules = axe
  .getRules(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"])
  .map((rule) => rule.ruleId);
const enhancedRules = axe.getRules(["wcag2aaa"]).map((rule) => rule.ruleId);

async function checkRules(page: Page, ruleIds: string[], mode: "no-preference" | "more") {
  const findings = await page.evaluate(
    async ({ rules, allowStandardColors }) => {
      await document.fonts.ready;
      const result = await window.axe.run(document, { runOnly: { type: "rule", values: rules } });
      const violations: string[] = [];
      const known: string[] = [];
      for (const rule of result.violations) {
        for (const node of rule.nodes) {
          const colors = node.any.find((check) => check.id === "color-contrast-enhanced")?.data;
          const pair = `${colors?.fgColor} on ${colors?.bgColor}`;
          // The standard theme targets AA for the primary button, inactive tabs and line numbers.
          if (
            allowStandardColors &&
            rule.id === "color-contrast-enhanced" &&
            ["#ffffff on #006ab3", "#475569 on #e2e8f0", "#6c6c6c on #f5f5f5"].includes(pair)
          ) {
            known.push(pair);
          } else {
            violations.push(
              [rule.id, node.target.join(" "), node.failureSummary, rule.helpUrl].join("\n"),
            );
          }
        }
      }
      const incomplete = result.incomplete.map((rule) => ({
        rule: rule.id,
        targets: rule.nodes.map((node) => node.target.join(" ")),
      }));
      return { violations, incomplete, known };
    },
    { rules: ruleIds, allowStandardColors: mode === "no-preference" },
  );
  if (findings.incomplete.length || findings.known.length) {
    console.info(
      "axe",
      mode,
      JSON.stringify({
        incomplete: findings.incomplete,
        knownContrastFindings: findings.known.length,
      }),
    );
  }
  assert.equal(findings.violations.length, 0, findings.violations.join("\n\n"));
}

async function checkAccessibility(page: Page) {
  await page.addScriptTag({ content: axe.source });
  for (const mode of ["no-preference", "more"] as const) {
    await page.emulateMedia({ contrast: mode });
    await checkRules(page, requiredRules, mode);
    await checkRules(page, enhancedRules, mode);
  }
}

describe("Explorer accessibility in Chromium", { timeout: 60000 }, () => {
  const openExplorer = useExplorerBrowser("accessibility");

  it("exposes the shortcut reference as a named accessible dialog", async () => {
    const page = await openExplorer();
    await page.getByRole("button", { name: "Keyboard shortcuts" }).click();
    await page.getByRole("dialog", { name: "Keyboard shortcuts" }).waitFor();
    await checkAccessibility(page);
  });

  it("lists the shortcuts with their actions in reading order", async () => {
    const page = await openExplorer();
    await page.getByRole("button", { name: "Keyboard shortcuts" }).click();
    const dialog = page.getByRole("dialog", { name: "Keyboard shortcuts" });
    await dialog.waitFor();
    const shortcuts = await dialog
      .locator(".keyboard-controls__item")
      .evaluateAll((items) =>
        items.map((item) => [
          item.querySelector("strong")!.innerText,
          item.querySelector("dd")!.innerText,
        ]),
      );
    assert.deepEqual(shortcuts, [
      ["Tab", "Move focus to the next element."],
      ["Shift + Tab", "Move focus to the previous element."],
      ["Arrow keys", "Navigate fragments or tabs."],
      ["Left click / Space", "Select a fragment."],
      ["Escape", "Focus the representation.\nPress again to clear the selection."],
      ["Home / End", "Go to the first or last tab."],
      ["Delete", "Close the tab\nor hide the representation."],
      ["Page Up / Page Down", "Scroll up or down."],
      ["Alt + Page Up", "Scroll left."],
      ["Alt + Page Down", "Scroll right."],
    ]);
  });

  it("centers each shortcut above its description and orders the two columns vertically", async () => {
    const page = await openExplorer();
    await page.getByRole("button", { name: "Keyboard shortcuts" }).click();
    const dialog = page.getByRole("dialog", { name: "Keyboard shortcuts" });
    await dialog.waitFor();
    await page.evaluate(() => document.fonts.ready);
    const positions = await dialog.locator(".keyboard-controls__item").evaluateAll((items) =>
      items.map((item) => {
        const row = item.getBoundingClientRect();
        const content = item.querySelector("dt")!.getBoundingClientRect();
        const firstKey = item.querySelector("kbd")!.getBoundingClientRect();
        const name = item.querySelector("strong")!.getBoundingClientRect();
        const description = item.querySelector("dd")!;
        const label = description.getBoundingClientRect();
        return {
          height: row.height,
          leftInset: content.left - row.left,
          rightInset: row.right - content.right,
          headingTop: content.top,
          descriptionTop: label.top,
          headingOffset: (firstKey.left + name.right - row.left - row.right) / 2,
          keyCenterOffset: (firstKey.top + firstKey.bottom - name.top - name.bottom) / 2,
          left: row.left,
          top: row.top,
          descriptionGap: label.top - content.bottom,
          descriptionColor: getComputedStyle(description).color,
        };
      }),
    );
    const leftColumn = positions.slice(0, 5);
    const rightColumn = positions.slice(5);
    assert.ok(leftColumn[0].left < rightColumn[0].left);
    for (const column of [leftColumn, rightColumn]) {
      assert.ok(column.every((position) => position.left === column[0].left));
      assert.ok(
        column.every((position, index) => index === 0 || position.top > column[index - 1].top),
      );
    }
    for (const [index, left] of leftColumn.entries()) {
      const right = rightColumn[index];
      assert.ok(Math.abs(left.headingTop - right.headingTop) < 1);
      assert.ok(Math.abs(left.descriptionTop - right.descriptionTop) < 1);
    }
    const heights = positions.map((position) => position.height);
    assert.ok(Math.max(...heights) - Math.min(...heights) < 1);
    for (const position of positions) {
      assert.ok(position.descriptionGap > 0);
      assert.equal(position.descriptionColor, "rgb(0, 0, 0)");
      assert.ok(position.leftInset > 0);
      assert.equal(position.leftInset, position.rightInset);
      assert.ok(Math.abs(position.headingOffset) < 1);
      assert.ok(Math.abs(position.keyCenterOffset) < 1);
    }
  });

  it("renders Hack jumps at regular weight while preserving syntax colors and other languages", async () => {
    const page = await openExplorer();
    await loadCompilation(page, "two-files");

    async function tokenStyle(representation: string, token: string) {
      const viewer = page.getByRole("application", { name: representation, exact: true });
      await viewer.scrollIntoViewIfNeeded();
      return viewer
        .getByText(token, { exact: true })
        .first()
        .evaluate((element) => {
          const { color, fontWeight } = getComputedStyle(element);
          return { color, fontWeight };
        });
    }

    const keywordColor = "rgb(134, 28, 132)";
    for (const jump of ["JMP", "JEQ"]) {
      assert.deepEqual(await tokenStyle("Hack", jump), { color: keywordColor, fontWeight: "400" });
    }
    assert.deepEqual(await tokenStyle("Hack", "D"), {
      color: "rgb(144, 40, 31)",
      fontWeight: "400",
    });
    assert.deepEqual(await tokenStyle("Hack", "0"), {
      color: "rgb(140, 37, 37)",
      fontWeight: "400",
    });
    assert.deepEqual(await tokenStyle("Jack", "class"), { color: keywordColor, fontWeight: "600" });
    assert.deepEqual(await tokenStyle("VM", "function"), {
      color: keywordColor,
      fontWeight: "600",
    });
  });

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
    for (const selector of [
      ".cm-layer .fragment-highlight",
      ".tree-highlight-layer--direct > div",
    ]) {
      await expectBox(
        page.locator(selector + ":visible").first(),
        "rgb(253, 230, 138)",
        "rgb(148, 96, 0)",
      );
    }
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
        const outline = colorScheme === "dark" ? "rgb(255, 255, 255)" : "rgb(0, 0, 0)";
        await expectChangeColors(panel, "before", "rgb(181, 0, 0)", "rgb(255, 255, 255)", outline);
        await expectChangeColors(panel, "after", "rgb(0, 232, 107)", "rgb(0, 0, 0)", outline);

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

  it("outlines changes in code and trees while keeping overlapping selections distinct", async () => {
    const page = await openExplorer();
    await loadCompilation(page, "optimization-control-flow");
    await page.getByRole("tab", { name: "Optimizations: Main.jack" }).click();
    await page.getByRole("option", { name: /2\. Constant Propagation/ }).click();
    for (const surface of [".cm-layer", ".tree-highlight-layer"]) {
      await expectBox(
        page.locator(surface + " .optimization-change--before:visible").first(),
        "rgba(239, 68, 68, 0.28)",
        "rgb(170, 37, 37)",
      );
      await expectBox(
        page.locator(surface + " .optimization-change--after:visible").first(),
        "rgba(34, 197, 94, 0.28)",
        "rgb(19, 112, 67)",
      );
    }
    await page.locator(".cm-content .optimization-change--before-text:visible").first().click();
    const overlap = page
      .locator(
        ".optimization-change--before-text .fragment-direct-text:visible, .fragment-direct-text .optimization-change--before-text:visible",
      )
      .first();
    assert.equal(
      await overlap.evaluate((element) => getComputedStyle(element).textDecorationStyle),
      "double",
    );
  });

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
      await page.getByRole("region", { name: "Optimizations for Main.jack" }).waitFor();
      await checkAccessibility(page);
    });
  }

  it("separates the plain mappings row from optimizations only in the compact menu", async () => {
    const page = await openExplorer(320);
    await page.getByRole("button", { name: "Header menu" }).click();
    const mappings = page.getByRole("button", { name: "Mappings" });
    const style = () =>
      mappings.evaluate((button) => {
        const row = getComputedStyle(button);
        const separator = getComputedStyle(button.previousElementSibling!, "::after");
        return [row.backgroundColor, row.borderColor, separator.height];
      });
    assert.deepEqual(await style(), ["rgba(0, 0, 0, 0)", "rgba(0, 0, 0, 0)", "1px"]);
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.getByRole("button", { name: "Header menu" }).waitFor({ state: "hidden" });
    assert.deepEqual(await style(), ["rgb(248, 250, 252)", "rgb(203, 213, 225)", "auto"]);
  });

  it("contrasts empty checkbox borders with the box and focused row", async () => {
    const page = await openExplorer();
    await page.getByRole("button", { name: "Optimizations" }).press("Enter");
    const checkbox = page.getByRole("checkbox", { name: "Constant Folding" });
    const colors = await checkbox.evaluate((input) => {
      const style = getComputedStyle(input);
      return {
        border: style.borderColor,
        box: style.backgroundColor,
        row: getComputedStyle(input.closest("label")!).backgroundColor,
      };
    });
    for (const background of [colors.box, colors.row]) {
      assert.ok(contrast(rgbColor(colors.border), rgbColor(background)) >= 3);
    }
  });

  it("keeps the standard blue and raises text contrast when more contrast is requested", async () => {
    const page = await openExplorer();
    await loadCompilation(page, "two-files");
    const open = page.getByRole("button", { name: "Open files" });
    const background = () => open.evaluate((button) => getComputedStyle(button).backgroundColor);
    assert.equal(await background(), "rgb(0, 106, 179)");
    await page.emulateMedia({ contrast: "more" });

    async function expectEnhancedContrast(element: Locator) {
      const [text, surface] = await element.evaluate((label) => {
        let parent = label;
        while (getComputedStyle(parent).backgroundColor === "rgba(0, 0, 0, 0)") {
          parent = parent.parentElement!;
        }
        return [getComputedStyle(label).color, getComputedStyle(parent).backgroundColor];
      });
      assert.ok(contrast(rgbColor(text), rgbColor(surface)) >= 7, text + " on " + surface);
    }

    await expectEnhancedContrast(page.locator(".cm-lineNumbers .cm-gutterElement:visible").first());
    const tab = page.getByRole("tab", { name: "Helper.jack", exact: true });
    await expectEnhancedContrast(tab);
    await tab.hover();
    await expectEnhancedContrast(tab);
    await expectEnhancedContrast(open);
    assert.equal(await background(), "rgb(0, 90, 152)");
    await open.hover();
    await expectEnhancedContrast(open);
    assert.equal(await background(), "rgb(0, 69, 116)");
    await page.mouse.down();
    await expectEnhancedContrast(open);
    assert.equal(await background(), "rgb(0, 53, 87)");
    await page.mouse.move(0, 0);
    await page.mouse.up();
  });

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
