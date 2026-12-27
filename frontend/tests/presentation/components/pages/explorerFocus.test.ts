import assert from "node:assert/strict";
import type { Locator } from "playwright-core";
import { describe, it } from "vitest";
import { loadCompilation, useExplorerBrowser } from "../../support/explorerBrowser";
import {
  button,
  openMappings,
  startCompilation,
  showCompilationError,
  showCompilationWarning,
  showImportConfirmation,
} from "../../support/explorerStates";
import { expectFocusAppearance } from "../../support/focusAppearance";

async function tabTo(owner: Locator, component = owner) {
  await owner.page().keyboard.press("Tab");
  await expectFocusAppearance(owner, component);
}

describe("WCAG 2.2 keyboard focus appearance in Chromium", { timeout: 60000 }, () => {
  const openExplorer = useExplorerBrowser("focus");

  it("distinguishes the toolbar, selected tab, representation panels and shortcuts", async () => {
    const page = await openExplorer();
    for (const name of [
      "Open files",
      "Compiler: Jack",
      "Optimizations",
      "Mappings",
      "Example: Add one",
    ]) {
      await tabTo(button(page, name));
    }
    await tabTo(page.getByRole("tab", { name: "AddOne.jack" }));
    for (const name of ["Jack", "AST", "VM"]) {
      const viewer = page.getByRole("application", { name, exact: true });
      await tabTo(viewer, page.getByRole("region", { name, exact: true }));
    }
    await tabTo(button(page, "Settings & Shortcuts"));
    await page.keyboard.press("Enter");
    await expectFocusAppearance(button(page, "Close settings"));
  });

  it("retains contrast against the darker border under the pointer", async () => {
    const page = await openExplorer();
    await button(page, "Optimizations").focus();
    await button(page, "Mappings").hover();
    await tabTo(button(page, "Mappings"));
  });

  it("keeps the compact menu focus rings inside the scrolling header", async () => {
    const page = await openExplorer(320);
    await page.setViewportSize({ width: 320, height: 256 });
    await tabTo(button(page, "Header menu"));
    await page.keyboard.press("Enter");
    await tabTo(button(page, "Open files"));
    await button(page, "Optimizations").press("Enter");
    const rows = page.locator("label").filter({ has: page.getByRole("checkbox") });
    for (const row of await rows.all()) {
      await tabTo(row.getByRole("checkbox"), row);
    }
    await tabTo(button(page, "Apply"));
  });

  it("marks the compact representation selector and its navigation buttons", async () => {
    const page = await openExplorer(320);
    await page.getByRole("tab", { name: "AddOne.jack" }).focus();
    await tabTo(page.getByTitle("Show representation"));
    await tabTo(button(page, "Next representation"));
    await page.keyboard.press("Enter");
    await page.keyboard.press("Shift+Tab");
    await page.keyboard.press("Shift+Tab");
    await expectFocusAppearance(button(page, "Previous representation"));
  });

  it("keeps the active tab clear of the tab scroll buttons", async () => {
    const page = await openExplorer();
    await loadCompilation(page, "two-files");
    await page.setViewportSize({ width: 320, height: 568 });
    await page.getByRole("tab", { name: "Main.jack", exact: true }).press("ArrowRight");
    await button(page, "Scroll tabs left").waitFor();
    await expectFocusAppearance(page.getByRole("tab", { name: "Helper.jack", exact: true }));
    await tabTo(button(page, "Scroll tabs left"));
    await tabTo(button(page, "Scroll tabs right"));
  });

  it("marks the selected dropdown choice, checkbox row and Apply button", async () => {
    const page = await openExplorer();
    await button(page, "Compiler: Jack").press("Enter");
    await expectFocusAppearance(button(page, "Jack"));
    await page.keyboard.press("Escape");
    await button(page, "Optimizations").press("Enter");
    const checkbox = page.getByRole("checkbox", { name: "Constant Folding" });
    await expectFocusAppearance(checkbox, page.locator("label").filter({ has: checkbox }));
    await page.keyboard.press("ArrowUp");
    await expectFocusAppearance(button(page, "Apply"));
  });

  it("marks the selected optimization step", async () => {
    const page = await openExplorer();
    await loadCompilation(page, "optimization-control-flow");
    await page.getByRole("tab", { name: "Main.jack", exact: true }).press("End");
    const list = page.getByRole("listbox", { name: "Optimization steps" });
    await tabTo(list, list.getByRole("option", { selected: true }));
  });

  it("keeps wrapped optimization steps visible while scrolling", async () => {
    const page = await openExplorer();
    await loadCompilation(page, "optimization-control-flow");
    await page.setViewportSize({ width: 320, height: 256 });
    await page.getByRole("tab", { name: "Main.jack", exact: true }).press("End");
    const list = page.getByRole("listbox", { name: "Optimization steps" });
    const selected = list.getByRole("option", { selected: true });
    await list.focus();
    await expectFocusAppearance(list, selected);
    await page.keyboard.press("End");
    await expectFocusAppearance(list, selected);
  });

  it("marks Cancel during compilation", async () => {
    const page = await openExplorer();
    await page.route("**/api/compilations/jack", () => {});
    await startCompilation(page);
    const cancel = button(page, "Cancel");
    await cancel.focus();
    await expectFocusAppearance(cancel);
    await page.keyboard.press("Enter");
  });

  it("marks Dismiss on errors and the scrollable diagnostics list", async () => {
    const page = await openExplorer();
    const dialog = await showCompilationError(page);
    const list = dialog.getByRole("list");
    await expectFocusAppearance(list);
    assert.equal(await list.getAttribute("tabindex"), "0");
    await page.keyboard.press("PageDown");
    await page.waitForFunction(() => (document.activeElement?.scrollTop ?? 0) > 0);
    await tabTo(button(page, "Dismiss"));
  });

  it("marks Dismiss on the yellow warning surface", async () => {
    const page = await openExplorer();
    await showCompilationWarning(page);
    await expectFocusAppearance(button(page, "Open mappings"));
    await tabTo(button(page, "Dismiss"));
  });

  for (const width of [1440, 320]) {
    it("marks mapping actions and deletion confirmation at width " + width, async () => {
      const page = await openExplorer();
      await openMappings(page);
      await page.setViewportSize({ width, height: 568 });
      await expectFocusAppearance(button(page, "Back to compiler"));
      for (const name of ["Import mappings", "Export mappings", "Delete mappings"]) {
        await tabTo(button(page, name));
      }
      await page.keyboard.press("Enter");
      const dialog = page.getByRole("dialog", { name: "Delete mappings?" });
      await expectFocusAppearance(dialog.getByRole("button", { name: "Export mappings" }));
      await tabTo(button(page, "Cancel"));
      await tabTo(button(page, "Confirm delete"));
    });

    it("marks the VM command, Hack editor and validation controls at width " + width, async () => {
      const page = await openExplorer();
      await openMappings(page);
      await page.setViewportSize({ width, height: 568 });
      await button(page, "Delete mappings").focus();
      if (width === 320) {
        await tabTo(page.getByTitle("VM commands"));
        await tabTo(button(page, "Next VM command"));
        await tabTo(button(page, "How to use"));
      } else {
        const list = page.getByRole("listbox", { name: "VM commands" });
        await tabTo(list, list.getByRole("option", { selected: true }));
      }
      await tabTo(
        page.getByRole("textbox", { name: "Hack template for add" }),
        page.locator(".mapping-workbench__code"),
      );
      await page.keyboard.type("@0");
      await page.keyboard.press("Escape");
      await tabTo(button(page, "Validate mapping"));
      await tabTo(button(page, "Validate All"));
    });

    for (const [panelName, shortcut, count] of [
      ["search", "Control+f", 11],
      ["goto-line", "Control+Alt+g", 3],
    ] as const) {
      it("marks every Hack " + panelName + " control at width " + width, async () => {
        const page = await openExplorer();
        await openMappings(page);
        await page.setViewportSize({ width, height: 568 });
        await page.getByRole("textbox", { name: "Hack template for add" }).press(shortcut);
        const panel = page.locator(".cm-" + panelName);
        await panel.waitFor();
        const controls = await panel.locator("input, button").all();
        assert.equal(controls.length, count);
        await expectFocusAppearance(controls[0]);
        for (const control of controls.slice(1)) {
          await tabTo(control);
        }
      });
    }
  }

  it("marks the replacement action when importing mappings", async () => {
    const page = await openExplorer();
    await openMappings(page);
    await showImportConfirmation(page);
    await page.keyboard.press("Tab");
    await tabTo(button(page, "Yes, replace"));
  });

  it("marks the scrollable desktop help and returns focus after closing mobile help", async () => {
    const page = await openExplorer();
    await openMappings(page);
    await page.setViewportSize({ width: 980, height: 500 });
    await page.getByRole("textbox", { name: "Hack template for add" }).press("Escape");
    await tabTo(page.locator(".mapping-workbench__help"));
    await page.setViewportSize({ width: 320, height: 500 });
    const help = button(page, "How to use");
    await help.press("Enter");
    await page.getByRole("dialog", { name: "How to use" }).waitFor();
    await expectFocusAppearance(button(page, "Close help"));
    await page.keyboard.press("Escape");
    await expectFocusAppearance(help);
  });
});
