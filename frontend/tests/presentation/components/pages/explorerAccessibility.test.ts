import { contrast, type Color } from "../../support/colorContrast";
import type { Locator } from "playwright-core";
import assert from "node:assert/strict";
import { describe, it } from "vitest";
import { checkAccessibility, collectEvidence, setSystemContrast } from "../../support/axeChecks";
import { recordOutline, recordGrayscale } from "../../support/contrastSamples";
import { loadCompilation, useExplorerBrowser } from "../../support/explorerBrowser";

function rgbColor(value: string): Color {
  const channels = value.match(/^rgb\((\d+), (\d+), (\d+)\)$/);
  assert.ok(channels, "Expected an opaque RGB color, got " + value);
  return [Number(channels[1]) / 255, Number(channels[2]) / 255, Number(channels[3]) / 255];
}

async function expectEnhancedContrast(element: Locator) {
  const [text, background] = await element.evaluate((label) => {
    let surface = label;
    // Transparent wrappers expose the surface underneath.
    while (getComputedStyle(surface).backgroundColor === "rgba(0, 0, 0, 0)") {
      surface = surface.parentElement!;
    }
    return [getComputedStyle(label).color, getComputedStyle(surface).backgroundColor];
  });
  const ratio = contrast(rgbColor(text), rgbColor(background));
  assert.ok(ratio >= 7, `${text} on ${background} needs 7:1 contrast, measured ${ratio}:1`);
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

describe("Explorer accessibility in Chromium", { timeout: 60000 }, () => {
  const openExplorer = useExplorerBrowser("accessibility");

  it("runs one wave across the panels only while compiling and respects reduced motion", async () => {
    const page = await openExplorer();
    const panel = page.getByRole("tabpanel");
    const waveCount = () =>
      panel.evaluate(
        (element) =>
          element
            .getAnimations({ subtree: true })
            .filter(
              (animation) =>
                animation instanceof CSSAnimation && animation.animationName === "compilation-wave",
            ).length,
      );
    await page.emulateMedia({ reducedMotion: "no-preference" });
    assert.equal(await waveCount(), 0);

    // Keep the request pending while the user changes motion preferences and cancels.
    await page.route("**/api/compilations/jack", () => {});
    await page.locator('input[type="file"]').setInputFiles({
      name: "Main.jack",
      mimeType: "text/plain",
      buffer: Buffer.from("class Main {}"),
    });
    const cancel = page.getByRole("button", { name: "Cancel" });
    await cancel.waitFor();
    assert.equal(await panel.getAttribute("aria-busy"), "true");
    assert.equal(await waveCount(), 1);
    await page.emulateMedia({ reducedMotion: "reduce" });
    assert.equal(await waveCount(), 0);
    await page.emulateMedia({ reducedMotion: "no-preference" });
    await cancel.click();
    assert.equal(await panel.getAttribute("aria-busy"), "false");
    assert.equal(await waveCount(), 0);
  });

  it("exposes the shortcut reference as a named accessible dialog", async ({ task }) => {
    const page = await openExplorer();
    await page.getByRole("button", { name: "Settings & Shortcuts" }).click();
    await page.getByRole("dialog", { name: "Settings & Shortcuts" }).waitFor();
    await checkAccessibility(page, task, "Settings & Shortcuts");
  });

  it("respects forced colors even when standard contrast overrides the system preference", async () => {
    const page = await openExplorer();
    await setSystemContrast(page, "more");
    const legend = page.locator(".compiler-explorer__legend-box--direct");
    const selectionColor = () => legend.evaluate((el) => getComputedStyle(el).backgroundColor);
    await page.getByRole("button", { name: "Settings & Shortcuts" }).click();
    await page.getByRole("button", { name: "Contrast System" }).click();
    await page.getByRole("button", { name: "Standard", exact: true }).click();
    await page.keyboard.press("Escape");

    assert.equal(await selectionColor(), "rgb(253, 230, 138)");
    await page.emulateMedia({ forcedColors: "active" });
    await page.waitForFunction(
      () =>
        getComputedStyle(document.querySelector(".compiler-explorer__legend-box--direct")!)
          .backgroundColor === "rgb(255, 221, 0)",
    );
  });

  it("lists the shortcuts with their actions in reading order", async () => {
    const page = await openExplorer();
    await page.getByRole("button", { name: "Settings & Shortcuts" }).click();
    const dialog = page.getByRole("dialog", { name: "Settings & Shortcuts" });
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
      ["Arrow keys", "Navigate fragments, tabs or list items."],
      ["Left click / Space", "Select a fragment."],
      ["Escape", "Leave fragment navigation. Press again to clear the selection."],
      ["Home / End", "Go to the first or last tab or list item."],
      ["Delete", "Close the tab or hide the representation."],
      ["Page Up / Page Down", "Scroll up or down."],
      ["Alt + Page Up", "Scroll left."],
      ["Alt + Page Down", "Scroll right."],
    ]);
  });

  it("pairs each shortcut with its action in one vertical list", async () => {
    const page = await openExplorer();
    await page.getByRole("button", { name: "Settings & Shortcuts" }).click();
    const dialog = page.getByRole("dialog", { name: "Settings & Shortcuts" });
    await dialog.waitFor();
    await page.evaluate(() => document.fonts.ready);

    const rows = await dialog.locator(".keyboard-controls__item").evaluateAll((items) =>
      items.map((item) => {
        const keys = item.querySelector("dt")!.getBoundingClientRect();
        const action = item.querySelector("dd")!.getBoundingClientRect();
        return { keys, action };
      }),
    );

    assert.equal(rows.length, 10);
    for (const [index, { keys, action }] of rows.entries()) {
      assert.ok(keys.right < action.left);
      assert.ok(keys.top < action.bottom && action.top < keys.bottom);
      assert.equal(action.left, rows[0].action.left);
      if (index > 0) {
        assert.ok(keys.top > rows[index - 1].keys.bottom);
      }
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

  it("marks the folded operator's VM context with a dashed outline", async ({ task }) => {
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
    // Only the evaluation stores outline measurements and a grayscale capture.
    if (collectEvidence) {
      await recordOutline(
        task,
        "Direct match",
        page.locator(".cm-layer .fragment-highlight:visible").first(),
      );
      await recordOutline(task, "Related context", marker);
      await recordGrayscale(task, page, "relationships");
    }
    await setSystemContrast(page, "more");
    assert.equal(
      await marker.evaluate((element) => getComputedStyle(element).outlineColor),
      "rgb(207, 73, 0)",
    );
    await expectBox(
      page.locator(".cm-layer .fragment-highlight:visible").first(),
      "rgb(255, 221, 0)",
    );
  });

  it("meets AAA text contrast for line numbers in both contrast modes", async () => {
    const page = await openExplorer();
    await loadCompilation(page, "two-files");
    const hack = page.getByRole("application", { name: "Hack" });
    const gutters = hack.locator(".cm-gutters");
    const lineNumber = gutters.locator(".cm-lineNumbers .cm-gutterElement:visible", {
      hasText: /^1$/,
    });

    for (const mode of ["no-preference", "more"] as const) {
      await setSystemContrast(page, mode);
      const text = await lineNumber.evaluate((element) => getComputedStyle(element).color);
      const background = await gutters.evaluate(
        (element) => getComputedStyle(element).backgroundColor,
      );
      const ratio = contrast(rgbColor(text), rgbColor(background));
      assert.ok(ratio >= 7, `Line numbers need 7:1 contrast in ${mode}, measured ${ratio}:1`);
    }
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
    await expectEnhancedContrast(instruction);
  });

  it("keeps other-file text unchanged on hover and darkens it only on selection", async () => {
    const page = await openExplorer();
    await loadCompilation(page, "two-files");
    await page.getByRole("tab", { name: "Helper.jack", exact: true }).click();
    const hack = page.getByRole("application", { name: "Hack" });
    const instruction = hack.getByText("(Main.compute)", { exact: true }).first();
    const color = () => instruction.evaluate((element) => getComputedStyle(element).color);
    const muted = "rgb(80, 87, 100)";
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
    assert.equal(await color(), "rgb(65, 73, 87)");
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

  it("outlines changes in code and trees while keeping overlapping selections distinct", async ({
    task,
  }) => {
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
    // Only the evaluation stores outline measurements and a grayscale capture.
    if (collectEvidence) {
      await recordOutline(
        task,
        "Before optimization",
        page.locator(".cm-layer .optimization-change--before:visible").first(),
      );
      await recordOutline(
        task,
        "After optimization",
        page.locator(".cm-layer .optimization-change--after:visible").first(),
      );
      await recordGrayscale(task, page, "optimization");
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
    it("checks the initial explorer at " + width + " CSS pixels", async ({ task }) => {
      const page = await openExplorer(width);
      // The compact menu covers both labels while expanded.
      if (width === 320) {
        for (const mode of ["no-preference", "more"] as const) {
          await setSystemContrast(page, mode);
          await expectEnhancedContrast(page.getByRole("tab", { name: "AddOne.jack" }));
          await expectEnhancedContrast(
            page.getByTitle("Show representation").getByText("Jack", { exact: true }),
          );
        }
      }
      await checkAccessibility(page, task, "AddOne.jack");
    });
    it("checks the optimization comparison at " + width + " CSS pixels", async ({ task }) => {
      const page = await openExplorer(width);
      await loadCompilation(page, "optimization-control-flow");
      await page.getByRole("tab", { name: "Optimizations: Main.jack" }).click();
      await page.getByRole("listbox", { name: "Optimizations" }).waitFor();
      await page.getByRole("region", { name: "Optimizations for Main.jack" }).waitFor();
      await checkAccessibility(page, task, "Optimization comparison");
    });
  }

  it("keeps only the two match labels in the compact optimization footer", async () => {
    const page = await openExplorer();
    await loadCompilation(page, "optimization-control-flow");
    await page.getByRole("tab", { name: "Optimizations: Main.jack" }).click();
    const footer = page.locator("footer.compiler-explorer__footer");
    const labels = () => footer.locator(".compiler-explorer__legend-item:visible").allInnerTexts();
    assert.deepEqual(await labels(), ["Direct match", "Contextual match", "Added", "Removed"]);

    await page.setViewportSize({ width: 320, height: 568 });
    await page.getByRole("button", { name: "Header menu" }).click();
    assert.deepEqual(await labels(), ["Direct match", "Contextual match"]);
    assert.equal(await footer.getByRole("button").count(), 0);
    assert.ok(await page.getByRole("button", { name: "Settings & Shortcuts" }).isVisible());
    const bounds = await footer.boundingBox();
    assert.ok(bounds && bounds.y + bounds.height <= 568);
  });

  it("overlays the workspace with evenly spaced rows and vertically centered labels", async () => {
    const page = await openExplorer(320);
    const tabs = page.getByRole("tab", { name: "AddOne.jack" });
    const initialBounds = await tabs.boundingBox();
    assert.ok(initialBounds);
    await page.getByRole("button", { name: "Header menu" }).click();
    assert.deepEqual(await tabs.boundingBox(), initialBounds);

    const controls = page.locator(".compiler-explorer__controls");
    const rows = await controls.getByRole("button").evaluateAll((buttons) =>
      buttons.map((button) => {
        const bounds = button.getBoundingClientRect();
        // Measure the visible label without the hidden labels that reserve picker width.
        const text = document.createTreeWalker(button, NodeFilter.SHOW_TEXT).nextNode()!;
        const range = document.createRange();
        range.selectNodeContents(text);
        const label = range.getBoundingClientRect();
        const center = (bounds.top + bounds.bottom) / 2;
        return {
          center,
          height: bounds.height,
          labelOffset: (label.top + label.bottom) / 2 - center,
        };
      }),
    );
    assert.equal(rows.length, 6);
    const spacing = rows[1].center - rows[0].center;
    for (const [index, row] of rows.entries()) {
      assert.equal(row.height, rows[0].height);
      assert.equal(row.center, rows[0].center + index * spacing);
      assert.ok(Math.abs(row.labelOffset) < 1);
    }

    await page.getByRole("button", { name: "Optimizations" }).click();
    assert.deepEqual(await tabs.boundingBox(), initialBounds);
    await page.mouse.click(10, 800);
    assert.equal(await controls.isVisible(), false);
  });

  it("gives mappings and settings the same dividers as the compact pickers", async () => {
    const page = await openExplorer(320);
    await page.getByRole("button", { name: "Header menu" }).click();
    const style = (name: string) =>
      page.getByRole("button", { name }).evaluate((button) => {
        const row = getComputedStyle(button);
        const separator = getComputedStyle(button, "::before");
        return [row.backgroundColor, row.borderColor, separator.height];
      });
    for (const name of [
      "Compiler: Jack",
      "Optimizations",
      "Mappings",
      "Example: Add one",
      "Settings & Shortcuts",
    ]) {
      assert.deepEqual(await style(name), ["rgba(0, 0, 0, 0)", "rgba(0, 0, 0, 0)", "1px"]);
    }
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.getByRole("button", { name: "Header menu" }).waitFor({ state: "hidden" });
    assert.deepEqual(await style("Mappings"), ["rgb(248, 250, 252)", "rgb(203, 213, 225)", "auto"]);
  });

  it("keeps the selected dropdown text readable on hover and press in higher contrast", async () => {
    const page = await openExplorer();
    await page.getByRole("button", { name: "Compiler: Jack" }).press("Enter");
    const choice = page.getByRole("button", { name: "Jack", pressed: true, exact: true });
    const color = () => choice.evaluate((element) => getComputedStyle(element).color);
    assert.equal(await color(), "rgb(0, 106, 179)");
    await setSystemContrast(page, "more");
    assert.equal(await color(), "rgb(0, 53, 87)");
    await expectEnhancedContrast(choice);
    await choice.hover();
    await expectEnhancedContrast(choice);
    await page.mouse.down();
    await expectEnhancedContrast(choice);
    await page.mouse.up();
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

  it("darkens close buttons on hover and lightens them on inactive tabs", async () => {
    const page = await openExplorer();
    await loadCompilation(page, "two-files");

    async function hoverBackground(title: string) {
      const close = page.getByTitle(title, { exact: true }).filter({ visible: true });
      await close.hover();
      return close
        .locator(".ui-close-button__symbol")
        .evaluate((symbol) => getComputedStyle(symbol).backgroundColor);
    }

    assert.equal(await hoverBackground("Close Main.jack tab"), "rgb(209, 213, 219)");
    assert.equal(await hoverBackground("Hide Jack panel"), "rgb(209, 213, 219)");
    assert.equal(await hoverBackground("Close Helper.jack tab"), "rgb(255, 255, 255)");
  });

  it("meets AAA contrast for inactive file tabs in both contrast modes", async () => {
    const page = await openExplorer();
    await loadCompilation(page, "two-files");
    const tab = page.getByRole("tab", { name: "Helper.jack", exact: true, selected: false });

    for (const mode of ["no-preference", "more"] as const) {
      await setSystemContrast(page, mode);
      await page.mouse.move(0, 0);
      await expectEnhancedContrast(tab);
      await tab.hover();
      await expectEnhancedContrast(tab);
      await page.mouse.down();
      await expectEnhancedContrast(tab);
      await page.mouse.move(0, 0);
      await page.mouse.up();
    }
  });

  it("keeps the standard blue and raises text contrast when more contrast is requested", async () => {
    const page = await openExplorer();
    await loadCompilation(page, "two-files");
    const open = page.getByRole("button", { name: "Open files" });
    const background = () => open.evaluate((button) => getComputedStyle(button).backgroundColor);
    assert.equal(await background(), "rgb(0, 106, 179)");
    await setSystemContrast(page, "more");

    await expectEnhancedContrast(page.locator(".cm-lineNumbers .cm-gutterElement:visible").first());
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

  it("checks the mapping editor", async ({ task }) => {
    const page = await openExplorer();
    await page.getByRole("button", { name: "Mappings" }).click();
    await page.getByRole("textbox", { name: "Hack template for add" }).waitFor();
    await checkAccessibility(page, task, "Mapping editor");
  });

  it("checks shared machine output and source tabs", async ({ task }) => {
    const page = await openExplorer();
    await loadCompilation(page, "two-files");
    await page.getByRole("application", { name: "Binary" }).waitFor();
    await checkAccessibility(page, task, "Two Jack files");
  });

  it("checks code from Main.jack while Helper.jack is selected", async ({ task }) => {
    const page = await openExplorer();
    await loadCompilation(page, "two-files");
    await page.getByRole("tab", { name: "Helper.jack", exact: true }).click();
    await page.getByRole("tab", { name: "Helper.jack", exact: true, selected: true }).waitFor();
    await page
      .getByRole("application", { name: "Hack" })
      .locator(".cm-other-source-file")
      .filter({ hasText: "(Main.compute)" })
      .first()
      .waitFor();
    await checkAccessibility(page, task, "Other-file code in Helper.jack");
  });

  it("checks a selection across Pascal, the parse tree and Jasmin", async ({ task }) => {
    const page = await openExplorer();
    await loadCompilation(page, "pascal-selection");
    await page.getByRole("application", { name: "Pascal" }).getByText("+", { exact: true }).click();
    await page
      .getByRole("application", { name: "Jasmin" })
      .locator(".fragment-highlight")
      .first()
      .waitFor();
    await checkAccessibility(page, task, "Pascal selection");
  });
});
