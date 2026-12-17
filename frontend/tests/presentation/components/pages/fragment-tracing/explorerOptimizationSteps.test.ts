import type { Locator, Page } from "playwright-core";
import { describe, expect, it } from "vitest";
import { loadCompilation, useExplorerBrowser } from "../../../support/explorerBrowser";
import { expectHighlight, markers, viewer } from "./renderedHighlights";

async function selectStep(page: Page, name: string) {
  const option = page.getByRole("option", { name });
  await option.click();
  expect(await option.getAttribute("aria-selected")).toBe("true");
}

async function expectReplacement(page: Page) {
  await expectHighlight(viewer(page, "Optimized Jack before"), "before", "x");
  await expectHighlight(viewer(page, "Optimized Jack after"), "after", "2");
  await expectHighlight(viewer(page, "Optimized AST before"), "before", "Variable x");
  await expectHighlight(viewer(page, "Optimized AST after"), "after", "Integer 2");
  // Both states also contain x and 2 in assignments. Only the return changes.
  for (const [side, statement] of [
    ["before", "return x;"],
    ["after", "return 2;"],
  ]) {
    const changedLine = viewer(page, "Optimized Jack " + side)
      .locator(".cm-line")
      .filter({ has: page.locator(".optimization-change--" + side + "-text") });
    expect((await changedLine.innerText()).trim()).toBe(statement);
    const returnValue = viewer(page, "Optimized AST " + side)
      .locator(".representation-tree__row")
      .last();
    expect(
      await returnValue.evaluate(
        (row, state) => row.classList.contains("optimization-change--" + state + "-text"),
        side,
      ),
    ).toBe(true);
  }
}

async function expectChangeColors(before: Locator, after: Locator) {
  const removal = await markers(before, "before").evaluate((marker) => {
    const style = getComputedStyle(marker);
    return { color: style.backgroundColor, pattern: style.backgroundImage };
  });
  expect(removal.color).toBe("rgba(239, 68, 68, 0.28)");
  expect(removal.pattern).toContain("repeating-linear-gradient");
  const addition = await markers(after, "after").evaluate(
    (marker) => getComputedStyle(marker).backgroundColor,
  );
  expect(addition).toBe("rgba(34, 197, 94, 0.28)");
}

async function expectRetainedLiteral(page: Page) {
  for (const side of ["before", "after"]) {
    await expectHighlight(viewer(page, "Optimized Jack " + side), "direct", "1");
    await expectHighlight(viewer(page, "Optimized AST " + side), "direct", "Integer 1");
  }
  await expectReplacement(page);
}

describe("Explorer optimization steps", { timeout: 60000 }, () => {
  const openExplorer = useExplorerBrowser("optimization-steps");

  async function openComparison(width = 1920) {
    const page = await openExplorer(width);
    await loadCompilation(page, "optimization-control-flow");
    await page.getByRole("tab", { name: "Optimizations: Main.jack" }).click();
    return page;
  }

  it("marks the entire constant branch and only the two surviving assignments after it", async () => {
    const page = await openComparison();

    await page
      .getByRole("option", { name: /1\. Unreachable Code Elimination/, selected: true })
      .waitFor();
    await expectHighlight(
      viewer(page, "Jack before"),
      "before",
      "if (true) { let x = 1; let x = 2; } else { let x = 3; }",
    );
    await expectHighlight(
      viewer(page, "Optimized Jack after"),
      "after",
      "let x = 1;",
      "let x = 2;",
    );
    await expectHighlight(
      viewer(page, "AST before"),
      "before",
      "If",
      "Keyword True",
      "Statements",
      "Let",
      "Target x",
      "Integer 1",
      "Let",
      "Target x",
      "Integer 2",
      "Statements",
      "Let",
      "Target x",
      "Integer 3",
    );
    await expectHighlight(
      viewer(page, "Optimized AST after"),
      "after",
      "Let",
      "Target x",
      "Integer 1",
      "Let",
      "Target x",
      "Integer 2",
    );
  });

  it("marks the replaced return value in text and trees using the default change colors", async () => {
    const page = await openComparison();

    await selectStep(page, "2. Constant Propagation");

    await expectReplacement(page);
    for (const name of ["Optimized Jack", "Optimized AST"]) {
      await expectChangeColors(viewer(page, name + " before"), viewer(page, name + " after"));
    }
  });

  it.each([
    { step: 3, value: 1 },
    { step: 4, value: 2 },
  ])("marks only the removed assignment to x in step $step", async ({ step, value }) => {
    const page = await openComparison();

    await selectStep(page, step + ". Dead Assignment Elimination");

    const assignment = "let x = " + value + ";";
    await expectHighlight(viewer(page, "Optimized Jack before"), "before", assignment);
    await expectHighlight(
      viewer(page, "Optimized AST before"),
      "before",
      "Let",
      "Target x",
      "Integer " + value,
    );
    const after = viewer(page, "Optimized Jack after");
    expect(await after.locator(".cm-content").innerText()).not.toContain(assignment);
    expect(await markers(after, "after").count()).toBe(0);
    expect(await markers(viewer(page, "Optimized AST after"), "after").count()).toBe(0);
  });

  it("announces the clicked change until the selection expands beyond it", async () => {
    const page = await openComparison();
    await selectStep(page, "2. Constant Propagation");
    const selection = page.getByRole("tabpanel").locator(':scope > [aria-live="polite"]');
    const variable = viewer(page, "Optimized Jack before").locator(
      ".optimization-change--before-text",
    );

    await variable.click();
    expect(await selection.textContent()).toBe("x. Direct match. Removed.");
    await variable.click();
    expect(await selection.textContent()).toBe("Return statement. Direct match.");

    await page.keyboard.press("Escape");
    await viewer(page, "Optimized AST after")
      .getByText("Integer 2", { exact: true })
      .last()
      .click();
    expect(await selection.textContent()).toBe("Integer 2. Direct match. Added.");
  });

  it("keeps the propagated return value across steps, source and VM until Escape", async () => {
    const page = await openComparison(3200);
    await selectStep(page, "2. Constant Propagation");
    const after = viewer(page, "Optimized Jack after");
    await after.locator(".optimization-change--after-text").click();
    await expectHighlight(after, "direct", "2");

    await selectStep(page, "4. Dead Assignment Elimination");
    await expectHighlight(after, "direct", "2");
    await expectHighlight(viewer(page, "Optimized Jack before"), "before", "let x = 2;");
    await page.getByRole("listbox", { name: "Optimization steps" }).press("Home");
    await expectHighlight(viewer(page, "Jack before"), "direct", "x");
    await expectHighlight(after, "direct", "x");

    const sourceTab = page.getByRole("tab", { name: "Main.jack", exact: true });
    await sourceTab.click();
    await expectHighlight(viewer(page, "Jack"), "direct", "x");
    await expectHighlight(viewer(page, "VM"), "direct", "push constant 2");
    await sourceTab.press("ArrowRight");
    await expectHighlight(after, "direct", "x");
    await page.keyboard.press("Escape");
    await expectHighlight(after, "direct");
    await sourceTab.click();
    await expectHighlight(viewer(page, "VM"), "direct");
  });

  it("keeps a removed literal selected when revisiting its step", async () => {
    const page = await openComparison();
    await selectStep(page, "2. Constant Propagation");
    await viewer(page, "Optimized AST before").getByText("Integer 1", { exact: true }).click();

    await selectStep(page, "3. Dead Assignment Elimination");
    await expectHighlight(viewer(page, "Optimized Jack before"), "direct", "1");
    await expectHighlight(viewer(page, "Optimized Jack after"), "direct");
    await selectStep(page, "4. Dead Assignment Elimination");
    await expectHighlight(viewer(page, "Optimized Jack before"), "direct");
    await selectStep(page, "2. Constant Propagation");
    await expectRetainedLiteral(page);
  });

  it("traces an unchanged literal both ways without losing the change markers", async () => {
    const page = await openComparison();
    await selectStep(page, "2. Constant Propagation");
    await expectReplacement(page);

    await viewer(page, "Optimized AST before").getByText("Integer 1", { exact: true }).click();
    await expectRetainedLiteral(page);

    await page.keyboard.press("Escape");
    const comparison = page.getByRole("tabpanel");
    await comparison.locator(".fragment-direct-text").first().waitFor({ state: "hidden" });
    expect(await markers(comparison, "direct").count()).toBe(0);
    await expectReplacement(page);

    await viewer(page, "Optimized Jack after")
      .locator(".cm-content")
      .getByText("1", { exact: true })
      .click();
    await expectRetainedLiteral(page);
  });
});
