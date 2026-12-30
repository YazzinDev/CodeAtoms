import type { Page } from "playwright-core";
import { describe, it } from "vitest";
import { checkAccessibility } from "../../support/axeChecks";
import { useExplorerBrowser } from "../../support/explorerBrowser";
import {
  button,
  openMappings,
  showCompilationError,
  showCompilationWarning,
  showImportConfirmation,
  startCompilation,
} from "../../support/explorerStates";

async function editMapping(page: Page) {
  await openMappings(page);
  const editor = page.getByRole("textbox", { name: "Hack template for add" });
  await editor.pressSequentially("@0");
  await page.getByRole("option", { selected: true }).getByText("Unapproved").waitFor();
}

async function validateMapping(page: Page, passed: boolean) {
  await editMapping(page);
  const testCase = {
    name: "Add the top two stack values",
    passed,
    stopReason: "COMPLETED",
    expectedProgramCounter: 1,
    actualProgramCounter: 1,
    executedCycles: 1,
    ramChecks: [
      {
        address: 0,
        initialValue: 258,
        expectedValue: 257,
        actualValue: passed ? 257 : 258,
        passed,
      },
    ],
  };
  await page.route("**/api/mappings/vm-hack/validate", (route) =>
    route.fulfill({ json: { vmPattern: "add", passed, cases: [testCase] } }),
  );
  await button(page, "Validate mapping").press("Enter");
  // Wait for the result rather than the transient progress message.
  if (passed) {
    await page.getByText("Passed all 1 test cases.").waitFor();
    await page
      .getByRole("option", { selected: true })
      .getByText("Approved", { exact: true })
      .waitFor();
  } else {
    await page.getByText("RAM mismatch").waitFor();
    await page.getByRole("alert").waitFor();
  }
}

describe("Explorer menus, diagnostics and mapping states in Chromium", { timeout: 60000 }, () => {
  const openExplorer = useExplorerBrowser("accessibility-states");

  for (const [view, trigger, choice] of [
    ["Compiler selection", "Compiler: Jack", "Jack"],
    ["Example selection", "Example: Add one", "Add one"],
  ] as const) {
    it("checks " + view, async ({ task }) => {
      const page = await openExplorer();
      await button(page, trigger).press("Enter");
      await page.getByRole("button", { name: choice, pressed: true, exact: true }).waitFor();
      await checkAccessibility(page, task, view);
    });
  }

  it("checks the optimization settings", async ({ task }) => {
    const page = await openExplorer();
    await button(page, "Optimizations").press("Enter");
    await page.getByRole("checkbox", { name: "Constant Folding" }).waitFor();
    await checkAccessibility(page, task, "Optimization settings");
  });

  it("checks the expanded compact header", async ({ task }) => {
    const page = await openExplorer(320);
    await button(page, "Header menu").press("Enter");
    await button(page, "Open files").waitFor();
    // The closed menu scan covers the file tab and representation label beneath the menu.
    await checkAccessibility(page, task, "Compact header menu", ".compiler-explorer__header");
  });

  it("checks the representation choices", async ({ task }) => {
    const page = await openExplorer(320);
    await page.getByTitle("Show representation").press("Enter");
    await page.getByRole("button", { name: "Jack", pressed: true, exact: true }).waitFor();
    await checkAccessibility(page, task, "Representation selection");
  });

  it("checks the workspace during compilation", async ({ task }) => {
    const page = await openExplorer();
    // Keep the request pending through both contrast scans.
    await page.route("**/api/compilations/jack", () => {});
    await startCompilation(page);
    await button(page, "Cancel").waitFor();
    await checkAccessibility(page, task, "Compilation in progress");
  });

  it("checks the compilation error dialog", async ({ task }) => {
    const page = await openExplorer();
    await showCompilationError(page);
    await checkAccessibility(page, task, "Compilation error");
  });

  it("checks the compilation warning dialog", async ({ task }) => {
    const page = await openExplorer();
    await showCompilationWarning(page);
    await checkAccessibility(page, task, "Compilation warning");
  });

  for (const width of [320, 768]) {
    it("checks the mapping editor at " + width + " CSS pixels", async ({ task }) => {
      const page = await openExplorer(width);
      await button(page, "Header menu").press("Enter");
      await openMappings(page);
      await page.getByRole("textbox", { name: "Hack template for add" }).waitFor();
      await checkAccessibility(page, task, "Mapping editor");
    });
  }

  it("checks an edited mapping before validation", async ({ task }) => {
    const page = await openExplorer();
    await editMapping(page);
    await checkAccessibility(page, task, "Mapping draft");
  });

  it("checks the compact command picker and mapping help", async ({ task }) => {
    const page = await openExplorer(320);
    await button(page, "Header menu").press("Enter");
    await openMappings(page);
    await page.getByTitle("VM commands").press("Enter");
    await button(page, "add Empty").waitFor();
    await checkAccessibility(page, task, "Mapping command choices");
    await page.keyboard.press("Escape");
    await button(page, "How to use").press("Enter");
    await page.getByRole("dialog", { name: "How to use" }).waitFor();
    await checkAccessibility(page, task, "Mapping help");
  });

  it("checks a Hack comment on the plain editor background", async ({ task }) => {
    const page = await openExplorer();
    await openMappings(page);
    const editor = page.getByRole("textbox", { name: "Hack template for add" });
    const comment = "// Read the stack pointer";
    await editor.pressSequentially(comment);
    // Keep the active line highlight on the instruction below the comment.
    await editor.press("Enter");
    await editor.pressSequentially("@0");
    await editor.press("Escape");
    await page.keyboard.press("Tab");
    await editor
      .locator(".cm-line:not(.cm-activeLine) span")
      .filter({ hasText: comment })
      .waitFor();
    await checkAccessibility(page, task, "Hack comment in mapping editor");
  });

  for (const passed of [true, false]) {
    const view = passed ? "Mapping validation passed" : "Mapping validation failed";
    it("checks " + view, async ({ task }) => {
      const page = await openExplorer();
      await validateMapping(page, passed);
      await checkAccessibility(page, task, view);
    });
  }

  it("checks the mapping deletion dialog", async ({ task }) => {
    const page = await openExplorer();
    await openMappings(page);
    await button(page, "Delete mappings").press("Enter");
    await page.getByRole("dialog", { name: "Delete mappings?" }).waitFor();
    await checkAccessibility(page, task, "Delete mappings");
  });

  it("checks the mapping import dialog", async ({ task }) => {
    const page = await openExplorer();
    await openMappings(page);
    await showImportConfirmation(page);
    await checkAccessibility(page, task, "Replace mappings");
  });

  for (const [view, shortcut, panel] of [
    ["Editor search", "Control+f", ".cm-search"],
    ["Editor go to line", "Control+Alt+g", ".cm-goto-line"],
  ] as const) {
    it("checks " + view, async ({ task }) => {
      const page = await openExplorer();
      await openMappings(page);
      await page.getByRole("textbox", { name: "Hack template for add" }).press(shortcut);
      await page.locator(panel).waitFor();
      await checkAccessibility(page, task, view);
    });
  }
});
