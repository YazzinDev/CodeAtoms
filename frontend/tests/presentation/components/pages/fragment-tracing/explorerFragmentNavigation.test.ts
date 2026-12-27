import assert from "node:assert/strict";
import type { Locator, Page } from "playwright-core";
import { describe, expect, it } from "vitest";
import { loadCompilation, useExplorerBrowser } from "../../../support/explorerBrowser";
import { expectHighlight, markers, viewer } from "./renderedHighlights";

const binaryFive = "0000000000000101";
const pushFiveWords = [
  binaryFive,
  "1110110000010000",
  "0000000000000000",
  "1111110000100000",
  "1110001100001000",
  "0000000000000000",
  "1111110111001000",
];

function sourceTab(page: Page, name: string) {
  return page.getByRole("tab", { name, exact: true });
}

function lineNumber(view: Locator, number: number) {
  return view.locator(".cm-lineNumbers").getByText(String(number), { exact: true });
}

/** Measure the code and its number in the same frame, even when instructions repeat. */
async function measureCodeLine(label: Locator) {
  return label.evaluate((number) => {
    const gutter = number.getBoundingClientRect();
    const center = gutter.top + gutter.height / 2;
    const lines = number.closest(".cm-scroller")?.querySelectorAll(".cm-line") ?? [];
    const line = Array.from(lines).find((row) => {
      const bounds = row.getBoundingClientRect();
      return bounds.top <= center && center < bounds.bottom;
    });
    // A missing line must not turn the click into a click on neighboring code.
    if (!line?.textContent) {
      throw new Error("Missing code beside line " + number.textContent);
    }
    const row = line.getBoundingClientRect();
    const range = document.createRange();
    range.selectNodeContents(line);
    const bounds = range.getBoundingClientRect();
    return {
      text: line.textContent,
      textHeight: row.height,
      textTop: row.top,
      numberHeight: gutter.height,
      numberTop: gutter.top,
      // Move half a monospace character in from the right edge.
      lastCharacterX: bounds.right - bounds.width / (2 * line.textContent.length),
      centerY: center,
    };
  });
}

async function clickLastCharacter(view: Locator, number: number, expectedLine: string) {
  const target = await measureCodeLine(lineNumber(view, number));
  expect(target.text).toBe(expectedLine);
  await view.page().mouse.click(target.lastCharacterX, target.centerY);
}

async function expectSelectedLines(view: Locator, expected: number[]) {
  const selected = await markers(view, "direct").boundingBox();
  assert.ok(selected);
  const numbers = await view.locator(".cm-lineNumbers .cm-gutterElement:visible").evaluateAll(
    (labels, block) =>
      labels
        .filter((label) => {
          const bounds = label.getBoundingClientRect();
          const center = bounds.top + bounds.height / 2;
          return center >= block.y && center < block.y + block.height;
        })
        .map((label) => Number(label.textContent)),
    selected,
  );
  expect(numbers).toEqual(expected);
}

async function expectFoldedExpression(page: Page) {
  await expectHighlight(viewer(page, "Jack"), "direct", "2 + 3");
  await expectHighlight(
    viewer(page, "AST"),
    "direct",
    "Binary expression",
    "Integer 2",
    "Operator Add",
    "Integer 3",
  );
  await expectHighlight(viewer(page, "Optimized AST"), "direct", "Integer 5");
  await expectHighlight(viewer(page, "Optimized Jack"), "direct", "5");
  await expectHighlight(viewer(page, "VM"), "direct", "push constant 5");
  const hack = viewer(page, "Hack");
  const binary = viewer(page, "Binary");
  await expectHighlight(hack, "direct", "@5", "D=A", "@SP", "A=M", "M=D", "@SP", "M=M+1");
  await expectHighlight(binary, "direct", ...pushFiveWords);
  await expectSelectedLines(hack, [133, 134, 135, 136, 137, 138, 139]);
  await expectSelectedLines(binary, [126, 127, 128, 129, 130, 131, 132]);
}

async function expectCentered(view: Locator, kind: "context" | "direct") {
  const marker = await markers(view, kind).boundingBox();
  assert.ok(marker);
  const viewport = await view.boundingBox();
  assert.ok(viewport);
  const offset = marker.y + marker.height / 2 - (viewport.y + viewport.height / 2);
  // Allow half a line for editor padding and fractional line heights.
  const lineHeight = await view
    .locator(".cm-line")
    .first()
    .evaluate((line) => line.getBoundingClientRect().height);
  expect(Math.abs(offset)).toBeLessThan(lineHeight / 2);
}

describe("Explorer fragment navigation", { timeout: 60000 }, () => {
  const openExplorer = useExplorerBrowser("fragment-navigation");

  async function openHelper() {
    const page = await openExplorer(2800);
    await loadCompilation(page, "two-files");
    await sourceTab(page, "Helper.jack").click();
    await page.evaluate(() => document.fonts.ready);
    return page;
  }

  it("expands the Jack selection by clicking its directly matched AST operator", async () => {
    const page = await openHelper();
    await viewer(page, "Jack").getByText("+", { exact: true }).click();
    const ast = viewer(page, "AST");
    await expectHighlight(ast, "direct", "Operator Add");

    await ast.getByText("Operator Add", { exact: true }).click();

    await expectFoldedExpression(page);
  });

  it("expands the Jack operator to the folded expression and then to the return statement", async () => {
    const page = await openHelper();
    const jack = viewer(page, "Jack");
    const plus = jack.getByText("+", { exact: true });

    await plus.click();
    await expectHighlight(jack, "direct", "+");
    await plus.click();
    await expectFoldedExpression(page);
    await plus.click();
    await expectHighlight(jack, "direct", "return 2 + 3;");
    await expectHighlight(viewer(page, "VM"), "direct", "push constant 5", "return");
  });

  it("distinguishes preview, direct selection and enclosing context in the default colors", async () => {
    const page = await openHelper();
    const jack = viewer(page, "Jack");
    const ast = viewer(page, "AST");
    const vm = viewer(page, "VM");
    const plus = jack.getByText("+", { exact: true });

    await plus.hover();
    expect(
      await vm
        .locator(".fragment-preview-contextual")
        .evaluate((marker) => getComputedStyle(marker).outlineStyle),
    ).toBe("dotted");
    expect(
      await jack
        .locator(".fragment-preview")
        .evaluate((marker) => getComputedStyle(marker).backgroundColor),
    ).toBe("rgba(253, 230, 138, 0.5)");

    await plus.click();
    await expectHighlight(ast, "direct", "Operator Add");
    await expectHighlight(
      ast,
      "context",
      "Binary expression",
      "Integer 2",
      "Operator Add",
      "Integer 3",
    );
    await expectHighlight(vm, "context", "push constant 5");
    expect(
      await markers(ast, "direct").evaluate((marker) => getComputedStyle(marker).backgroundColor),
    ).toBe("rgb(253, 230, 138)");
    expect(
      await markers(ast, "context").evaluate((marker) => getComputedStyle(marker).borderStyle),
    ).toBe("dashed");
    expect(
      await markers(vm, "context").evaluate((marker) => getComputedStyle(marker).outlineStyle),
    ).toBe("dashed");
    expect(await markers(vm, "direct").count()).toBe(0);
  });

  it.each([200, 300])(
    "scales AST icons and keeps line numbers and selected fragments aligned at %i percent font size",
    async (fontSizePercent) => {
      const page = await openExplorer(1800);
      const jack = viewer(page, "Jack");
      const original = await measureCodeLine(lineNumber(jack, 3));
      const icon = viewer(page, "AST").locator(".representation-tree__icon .ui-svg-icon").first();
      const originalIcon = await icon.boundingBox();
      assert.ok(originalIcon);
      await jack.getByText("+", { exact: true }).click();
      await page.getByRole("button", { name: "Settings & Shortcuts" }).click();
      const increase = page.getByRole("button", { name: "Increase font size" });

      for (let percent = 100; percent < fontSizePercent; percent += 10) {
        await increase.press("Enter");
      }
      const size = page.getByRole("group", { name: "Font size" }).getByRole("status");
      expect(await size.innerText()).toBe(`${fontSizePercent}%`);
      expect(await increase.isDisabled()).toBe(fontSizePercent === 300);
      await page.getByRole("button", { name: "Close", exact: true }).click();

      await expectHighlight(jack, "direct", "+");
      await expectHighlight(viewer(page, "AST"), "direct", "Operator Add");
      const scaledIcon = await icon.boundingBox();
      assert.ok(scaledIcon);
      expect(scaledIcon.width).toBeCloseTo((originalIcon.width * fontSizePercent) / 100, 1);
      expect(scaledIcon.height).toBeCloseTo((originalIcon.height * fontSizePercent) / 100, 1);

      const line = await measureCodeLine(lineNumber(jack, 3));
      expect(line.text.trim()).toBe("return n + 1;");
      expect(line.textHeight).toBeCloseTo((original.textHeight * fontSizePercent) / 100, 0);
      expect(line.textTop).toBeCloseTo(line.numberTop, 0);
      expect(line.textHeight).toBeCloseTo(line.numberHeight, 0);
    },
  );

  it("keeps other text views in place when automatic scrolling is off", async () => {
    const page = await openHelper();
    await page.getByRole("button", { name: "Settings & Shortcuts" }).click();
    await page.getByRole("checkbox", { name: "Auto-scroll to matching fragments" }).uncheck();
    await page.keyboard.press("Escape");

    await viewer(page, "Jack").getByText("+", { exact: true }).click();
    await expectHighlight(viewer(page, "VM"), "context", "push constant 5");

    for (const output of [viewer(page, "Hack"), viewer(page, "Binary")]) {
      expect(await output.evaluate((view) => view.scrollTop)).toBe(0);
    }
  });

  it("scrolls machine output only on confirmation and shows the start of an oversized selection", async () => {
    const page = await openHelper();
    const plus = viewer(page, "Jack").getByText("+", { exact: true });
    const binary = viewer(page, "Binary");
    const outputs = [viewer(page, "Hack"), binary];

    await plus.hover();
    await viewer(page, "VM").locator(".fragment-preview-contextual").waitFor();
    for (const output of outputs) {
      expect(await output.evaluate((view) => view.scrollTop)).toBe(0);
    }

    await plus.click();
    await expectHighlight(binary, "context", ...pushFiveWords);
    for (const output of outputs) {
      expect(await output.evaluate((view) => view.scrollTop)).toBeGreaterThan(0);
      await expectCentered(output, "context");
    }

    await plus.click();
    await plus.click();
    await expectHighlight(viewer(page, "Jack"), "direct", "return 2 + 3;");
    for (const output of outputs) {
      const viewport = await output.boundingBox();
      const block = await markers(output, "direct").boundingBox();
      assert.ok(viewport && block);
      expect(block.height).toBeGreaterThan(viewport.height);
      expect(block.y).toBeGreaterThanOrEqual(viewport.y);
      expect(block.y - viewport.y).toBeLessThan(viewport.height / 2);
    }
  });

  it("brings an offscreen return subtree into view on click but not on hover", async () => {
    const page = await openExplorer(3200);
    await page.setViewportSize({ width: 3200, height: 480 });
    await loadCompilation(page, "optimization-control-flow");
    const keyword = viewer(page, "Jack").getByText("return", { exact: true });
    const ast = viewer(page, "AST");

    await keyword.hover();
    await viewer(page, "VM").locator(".fragment-preview").first().waitFor();
    expect(await ast.evaluate((view) => view.scrollTop)).toBe(0);
    await keyword.click();
    await expectHighlight(ast, "direct", "Return", "Variable x");
    expect(await ast.evaluate((view) => view.scrollTop)).toBeGreaterThan(0);
  });

  it.each(["Main.jack", "Helper.jack"])(
    "traces a binary field from %s back to the expression in Helper without moving the source line",
    async (initialFile) => {
      const page = await openExplorer(2800);
      await loadCompilation(page, "two-files");
      await sourceTab(page, initialFile).click();
      const binary = viewer(page, "Binary");
      const hack = viewer(page, "Hack");
      const jack = viewer(page, "Jack");
      await page.evaluate(() => document.fonts.ready);
      const height = await binary
        .locator(".cm-line")
        .first()
        .evaluate((line) => line.getBoundingClientRect().height);
      await binary.hover();
      // Scroll into Helper's output and leave line 126 above the center of the viewport.
      await page.mouse.wheel(0, Math.round(100 * height));
      await lineNumber(binary, 110).waitFor();
      await page.mouse.wheel(0, Math.round(12 * height));
      const label = lineNumber(binary, 126);
      // Clear the hover preview before measuring the source position.
      await page.mouse.move(1, 1);
      await label.hover();
      const original = await label.boundingBox();
      assert.ok(original);
      expect(await sourceTab(page, initialFile).getAttribute("aria-selected")).toBe("true");

      await clickLastCharacter(binary, 126, binaryFive);
      await page.getByRole("tab", { name: "Helper.jack", exact: true, selected: true }).waitFor();
      await expectHighlight(binary, "direct", "000000000000101");
      await expectHighlight(hack, "direct", "5");
      await expectCentered(hack, "direct");
      await expectHighlight(jack, "context", "2 + 3");
      expect(await markers(jack, "direct").count()).toBe(0);
      const current = await label.boundingBox();
      assert.ok(current);
      expect(Math.abs(current.y - original.y)).toBeLessThan(1);

      await clickLastCharacter(binary, 126, binaryFive);
      await expectHighlight(binary, "direct", binaryFive);
      await expectHighlight(hack, "direct", "@5");
      await expectHighlight(jack, "context", "2 + 3");
      expect(await markers(jack, "direct").count()).toBe(0);
      await clickLastCharacter(binary, 126, binaryFive);
      await expectFoldedExpression(page);
    },
  );

  it("keeps a source selection through another file and a reopened optimization tab", async () => {
    const page = await openHelper();
    const comparison = "Optimizations: Helper.jack";
    await viewer(page, "Jack").getByText("+", { exact: true }).click();
    await sourceTab(page, "Main.jack").click();
    await sourceTab(page, comparison).click();
    await expectHighlight(viewer(page, "Jack before"), "direct", "+");
    await expectHighlight(viewer(page, "Optimized Jack after"), "context", "5");

    await page.getByTitle("Close " + comparison + " tab", { exact: true }).click();
    await page.getByRole("button", { name: "Reopen tabs and representations" }).click();
    await page.getByRole("button", { name: comparison, exact: true }).click();
    await expectHighlight(viewer(page, "AST before"), "direct", "Operator Add");
    await page.getByRole("heading", { name: "Optimizations", exact: true }).click();
    await sourceTab(page, "Helper.jack").click();
    await expectHighlight(viewer(page, "Jack"), "direct");
  });

  it("reopens the closed source tab when a Hack operand belongs to that file", async () => {
    const page = await openExplorer(1920);
    await loadCompilation(page, "os-standalone");
    await page.getByTitle("Close Helper.jack tab", { exact: true }).click();
    expect(await sourceTab(page, "Helper.jack").count()).toBe(0);
    expect(await sourceTab(page, "Other.jack").getAttribute("aria-selected")).toBe("true");

    await clickLastCharacter(viewer(page, "Hack"), 3, "D=A");

    await page.getByRole("tab", { name: "Helper.jack", selected: true, exact: true }).waitFor();
    await expectHighlight(viewer(page, "Hack"), "direct", "A");
    await expectHighlight(
      viewer(page, "Jack"),
      "context",
      "function int twice(int value) { return value * 2; }",
    );
  });

  it("keeps Sys active when selecting the binary stack initialization", async () => {
    const page = await openExplorer(1920);
    await loadCompilation(page, "bootstrap");
    await sourceTab(page, "Sys.jack").click();

    await clickLastCharacter(viewer(page, "Binary"), 1, "0000000100000000");

    await expectHighlight(viewer(page, "Binary"), "direct", "000000100000000");
    await expectHighlight(viewer(page, "Hack"), "direct", "256");
    expect(await sourceTab(page, "Sys.jack").getAttribute("aria-selected")).toBe("true");
    expect(await markers(viewer(page, "Jack"), "direct").count()).toBe(0);
    expect(await markers(viewer(page, "Jack"), "context").count()).toBe(0);
  });

  it("keeps binary line numbers aligned across a large scroll and the italic font swap", async () => {
    const page = await openExplorer(2800);
    await loadCompilation(page, "two-files");
    const binary = viewer(page, "Binary");
    await page.evaluate(() => document.fonts.ready);
    const lineHeight = await binary
      .locator(".cm-line")
      .first()
      .evaluate((line) => line.getBoundingClientRect().height);

    // Helper's code first needs the italic face when it enters the rendered window.
    let releaseFont!: () => void;
    const fontGate = new Promise<void>((resolve) => {
      releaseFont = resolve;
    });
    await page.route("**/*400-italic.woff2*", async (route) => {
      await fontGate;
      await route.continue();
    });

    // One wheel event brings line 126 into view without an intermediate scroll measurement.
    await binary.hover();
    await page.mouse.wheel(0, Math.round(112 * lineHeight));
    const label = lineNumber(binary, 126);
    let loading;
    try {
      await label.hover();
      expect(await page.evaluate(() => document.fonts.status)).toBe("loading");
      loading = await measureCodeLine(label);
    } finally {
      releaseFont();
    }
    await page.evaluate(() => document.fonts.ready);
    const loaded = await measureCodeLine(label);

    // Screenshot preparation can change editor attributes and hide a stale gutter height.
    for (const line of [loaded, loading]) {
      expect(line.text).toBe(binaryFive);
      expect(line.textHeight).toBeCloseTo(lineHeight);
      expect(line.numberHeight).toBeCloseTo(lineHeight);
      expect(line.textTop).toBeCloseTo(line.numberTop);
    }
  });
});
