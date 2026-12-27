import type { Locator, Page } from "playwright-core";
import assert from "node:assert/strict";
import { describe, it } from "vitest";
import { loadCompilation, useExplorerBrowser } from "../../support/explorerBrowser";
import { recordOutline } from "../../support/contrastSamples";

async function expectFocus(target: Locator) {
  await target.page().waitForFunction(
    (element) => {
      const bounds = element.getBoundingClientRect();
      const center = document.elementFromPoint(
        bounds.x + bounds.width / 2,
        bounds.y + bounds.height / 2,
      );
      return element.matches(":focus-visible") && element.contains(center);
    },
    await target.elementHandle(),
    { timeout: 3000 },
  );
}

async function tabTo(target: Locator) {
  await target.page().keyboard.press("Tab");
  await expectFocus(target);
}

function panelBorder(viewer: Locator) {
  return viewer.evaluate(
    (element) =>
      getComputedStyle(element.closest(".representation-panel")!, "::after").borderTopStyle,
  );
}

async function expectFragmentFocus(viewer: Locator, message: string) {
  const marker = viewer.locator(".fragment-navigation-target").first();
  await marker.waitFor({ timeout: 3000 });
  assert.equal(await marker.evaluate((element) => getComputedStyle(element).outlineStyle), "solid");
  assert.equal(await viewer.locator('[aria-live="polite"]').textContent(), message);
  assert.equal(await viewer.getAttribute("aria-keyshortcuts"), null);
  assert.equal(await panelBorder(viewer), "none");
}

/** Read the browser tree separately from the live region in the DOM. */
async function readAnnouncement(page: Page, message: string) {
  const session = await page.context().newCDPSession(page);
  try {
    const { nodes } = await session.send("Accessibility.getFullAXTree");
    const announcement = nodes.find((node) => !node.ignored && node.name?.value === message);
    assert.ok(announcement, "Missing context in the browser accessibility tree");
    return announcement.name?.value;
  } finally {
    await session.detach();
  }
}

const keyboardRoutes = [
  ["two-files", ["Jack", "AST", "Optimized AST", "Optimized Jack", "VM", "Hack", "Binary"]],
  [
    "optimization-control-flow",
    [
      "Optimized Jack before",
      "Optimized Jack after",
      "Optimized AST before",
      "Optimized AST after",
    ],
  ],
  ["pascal-selection", ["Pascal", "Parse Tree", "Jasmin"]],
] as const;

async function openRoute(page: Page, scenario: string, width: number, height: number) {
  await loadCompilation(page, scenario);
  await page.setViewportSize({ width, height });
  // Helper.jack contains the folded expression. The second comparison step has both AST views.
  if (scenario === "two-files") {
    await page.getByRole("tab", { name: "Main.jack", exact: true }).press("ArrowRight");
  } else if (scenario === "optimization-control-flow") {
    await page.getByRole("tab", { name: "Main.jack", exact: true }).press("End");
    await page.getByRole("listbox", { name: "Optimization steps" }).press("ArrowDown");
  }
}

async function followFragments(page: Page, names: readonly string[]) {
  const viewer = (name: string) => page.getByRole("application", { name, exact: true });
  await viewer(names[0]).press("ArrowRight");
  for (const [index, name] of names.entries()) {
    // The first arrow establishes the fragment focus for the subsequent Tab presses.
    if (index > 0) {
      await page.keyboard.press("Tab");
    }
    const current = viewer(name);
    await expectFocus(current);
    await current.locator(".fragment-navigation-target").first().waitFor({ timeout: 3000 });
  }
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
}

describe("Explorer keyboard navigation", { timeout: 60000 }, () => {
  const openExplorer = useExplorerBrowser("keyboard");

  it("reaches shortcuts by Tab and restores focus and selection after either close action", async () => {
    const page = await openExplorer();
    const jack = page.getByRole("application", { name: "Jack", exact: true });
    const vm = page.getByRole("application", { name: "VM", exact: true });
    const button = page.getByRole("button", { name: "Settings & Shortcuts" });
    const close = page.getByRole("dialog").getByRole("button", { name: "Close settings" });
    await jack.press("ArrowRight");
    await page.keyboard.press("Space");
    const selection = vm.locator(".fragment-highlight").first();
    await selection.waitFor();
    await vm.focus();
    await tabTo(button);
    assert.equal(
      await button.evaluate((element) => getComputedStyle(element).outlineStyle),
      "solid",
    );

    await page.keyboard.press("Enter");
    await expectFocus(close);
    assert.equal(
      await close.evaluate((element) => getComputedStyle(element).outlineStyle),
      "solid",
    );
    // The modal keeps the underlying workspace inert.
    await button.evaluate((element) => element.focus());
    await expectFocus(close);
    await page.keyboard.press("Escape");
    await expectFocus(button);
    assert.ok(await selection.isVisible());

    await page.keyboard.press("Space");
    await expectFocus(close);
    await page.keyboard.press("Enter");
    await expectFocus(button);
    assert.ok(await selection.isVisible());
    await page.keyboard.press("Shift+Tab");
    await expectFocus(vm);
  });

  it("allows reducing the font to 10% and restores that minimum after a reload", async () => {
    const page = await openExplorer();
    const settings = page.getByRole("button", { name: "Settings & Shortcuts" });
    const decrease = page.getByRole("button", { name: "Decrease font size" });
    const size = page.getByRole("group", { name: "Font size" }).getByRole("status");
    await settings.press("Enter");
    for (let percent = 90; percent >= 10; percent -= 10) {
      await decrease.press("Enter");
      assert.equal(await size.innerText(), `${percent}%`);
    }
    assert.ok(await decrease.isDisabled());

    await page.reload();
    const row = page.locator(".representation-tree__row").first();
    const icon = await row.locator(".ui-svg-icon").boundingBox();
    const bounds = await row.boundingBox();
    assert.ok(icon && bounds && icon.height <= bounds.height);
    await settings.press("Enter");
    assert.equal(await size.innerText(), "10%");
    assert.ok(await decrease.isDisabled());
    await page.getByRole("button", { name: "Increase font size" }).press("Enter");
    assert.equal(await size.innerText(), "20%");
  });

  it("shares saved settings between the compact menu and footer and persists a reset", async () => {
    const page = await openExplorer(320);
    const menu = page.getByRole("button", { name: "Header menu" });
    const settings = page.getByRole("button", { name: "Settings & Shortcuts" });
    const autoScroll = page.getByRole("checkbox", { name: "Auto-scroll to matching fragments" });
    const contrast = page.getByRole("button", { name: /^Contrast / });
    const jack = page.getByRole("application", { name: "Jack", exact: true });
    const ast = page.getByRole("application", { name: "AST", exact: true });
    const font = (view: Locator) =>
      view.evaluate((element) => parseFloat(getComputedStyle(element).fontSize));
    const baseSize = await font(jack);
    await menu.press("Enter");
    await settings.press("Enter");
    await page.getByRole("button", { name: "Increase font size" }).press("Enter");
    await contrast.press("Enter");
    await expectFocus(page.getByRole("button", { name: "System", pressed: true }));
    await page.keyboard.press("ArrowUp");
    await expectFocus(page.getByRole("button", { name: "High", exact: true }));
    await page.keyboard.press("Enter");
    await expectFocus(contrast);
    await autoScroll.press("Space");
    await page.keyboard.press("Escape");
    await expectFocus(settings);
    await page.keyboard.press("Tab");
    assert.equal(await menu.getAttribute("aria-expanded"), "false");

    await page.setViewportSize({ width: 1440, height: 900 });
    await page.reload();
    await jack.waitFor();
    assert.ok(Math.abs((await font(jack)) - baseSize * 1.1) < 0.01);
    assert.equal(await font(ast), await font(jack));
    const legendColor = () =>
      page
        .locator(".compiler-explorer__legend-box--direct")
        .evaluate((el) => getComputedStyle(el).backgroundColor);
    assert.equal(await legendColor(), "rgb(255, 221, 0)");
    await settings.click();
    assert.equal(await contrast.innerText(), "High");
    await contrast.press("Enter");
    await expectFocus(page.getByRole("button", { name: "High", pressed: true }));
    await page.keyboard.press("Escape");
    await expectFocus(contrast);
    assert.equal(await autoScroll.isChecked(), false);

    await page.getByRole("button", { name: "Reset settings" }).click();
    await page.getByRole("button", { name: "Close", exact: true }).click();
    await page.reload();
    await jack.waitFor();
    assert.equal(await font(jack), baseSize);
    assert.equal(await legendColor(), "rgb(253, 230, 138)");
    await settings.click();
    assert.equal(await contrast.innerText(), "System");
    assert.equal(await autoScroll.isChecked(), true);
  });

  it("keeps settings in the mapping footer until the header menu takes over", async () => {
    const page = await openExplorer();
    const footer = page.locator("footer.compiler-explorer__footer");
    const settings = page.getByRole("button", { name: "Settings & Shortcuts" });
    const menu = page.getByRole("button", { name: "Header menu" });
    const back = page.getByRole("button", { name: "Back to compiler" });
    const originalPosition = await settings.boundingBox();

    await page.getByRole("button", { name: "Mappings" }).press("Enter");
    await expectFocus(back);
    assert.equal(await footer.innerText(), "Settings & Shortcuts");
    assert.deepEqual(await settings.boundingBox(), originalPosition);
    await settings.press("Enter");
    await page.getByRole("dialog", { name: "Settings & Shortcuts" }).waitFor();

    await page.setViewportSize({ width: 375, height: 812 });
    await page.locator(".compiler-explorer__menu-button").waitFor();
    assert.ok(await footer.isHidden());
    await page.keyboard.press("Escape");
    await expectFocus(menu);
    await menu.press("Enter");
    assert.ok(await settings.isVisible());
    await page.keyboard.press("Escape");
    await back.press("Enter");
    assert.ok(await footer.getByText("Direct match").isVisible());
    assert.ok(await footer.getByText("Contextual match").isVisible());
  });

  it("returns focus to the file tab when resizing hides the shortcut button", async () => {
    const page = await openExplorer();
    await page.getByRole("button", { name: "Settings & Shortcuts" }).press("Enter");
    await page.setViewportSize({ width: 375, height: 812 });
    const footer = page.locator("footer.compiler-explorer__footer");
    assert.ok(await footer.isVisible());
    assert.ok(await footer.locator(".explorer-settings-button").isHidden());
    const dialog = page.getByRole("dialog", { name: "Settings & Shortcuts" });
    assert.ok(await dialog.evaluate((element) => element.scrollWidth <= element.clientWidth));
    await page.keyboard.press("Escape");
    await expectFocus(page.getByRole("tab", { name: "AddOne.jack" }));
  });

  for (const name of ["Jack", "AST"]) {
    it(
      "leaves " + name + " fragments before clearing the selection or hiding the panel",
      async () => {
        const page = await openExplorer();
        const viewer = page.getByRole("application", { name, exact: true });
        const panel = page.getByRole("region", { name, exact: true });
        const vm = page.getByRole("application", { name: "VM", exact: true });
        const marker = vm.locator(".fragment-highlight").first();
        await viewer.press("ArrowRight");
        await viewer.press("ArrowRight");
        await viewer.press("Space");
        await marker.waitFor();
        await viewer.locator(".fragment-navigation-target").first().waitFor();
        assert.equal(await panelBorder(viewer), "none");
        await page.keyboard.press("Delete");
        await expectFocus(viewer);
        await page.keyboard.press("Escape");
        await viewer.locator(".fragment-navigation-target").first().waitFor({ state: "hidden" });
        assert.equal(await panelBorder(viewer), "solid");
        assert.equal(await viewer.getAttribute("aria-keyshortcuts"), "Delete");
        assert.ok(await marker.isVisible());
        await page.keyboard.press("Escape");
        await marker.waitFor({ state: "hidden" });

        await page.keyboard.press("ArrowRight");
        await page.keyboard.press("Space");
        await marker.waitFor();
        await page.keyboard.press("Escape");
        await page.keyboard.press("Delete");
        await panel.waitFor({ state: "hidden" });
        await expectFocus(
          name === "Jack" ? page.getByRole("application", { name: "AST", exact: true }) : vm,
        );
        assert.ok(await marker.isVisible());
      },
    );
  }

  it("focuses the reopened panel when the reopen menu disappears", async () => {
    const page = await openExplorer();
    const jack = page.getByRole("application", { name: "Jack", exact: true });
    await jack.press("Delete");
    await page.keyboard.press("Shift+Tab");
    await expectFocus(page.getByRole("button", { name: "Reopen tabs and representations" }));
    await page.keyboard.press("Enter");
    await page.keyboard.press("Enter");
    await expectFocus(jack);
  });

  it("keeps a held Delete from hiding the next representation", async () => {
    const page = await openExplorer();
    await page.getByRole("application", { name: "Jack", exact: true }).focus();
    await page.keyboard.down("Delete");
    await page.keyboard.down("Delete");
    await page.keyboard.up("Delete");
    await expectFocus(page.getByRole("application", { name: "AST", exact: true }));
  });

  it("moves left when hiding the last column and returns to the file when none remain", async () => {
    const page = await openExplorer();
    const viewer = (name: string) => page.getByRole("application", { name, exact: true });
    await viewer("VM").press("Delete");
    await expectFocus(viewer("AST"));
    await page.keyboard.press("Delete");
    await expectFocus(viewer("Jack"));
    await page.keyboard.press("Delete");
    await expectFocus(page.getByRole("tab", { name: "AddOne.jack", selected: true }));
  });

  it("focuses the matching AST fragment immediately when tabbing from a selected Jack function", async () => {
    const page = await openExplorer();
    const jack = page.getByRole("application", { name: "Jack", exact: true });
    const ast = page.getByRole("application", { name: "AST", exact: true });
    await jack.press("ArrowRight");
    await jack.press("ArrowRight");
    await jack.press("Space");
    // A neighboring panel still exposes its own shortcuts until focus enters it.
    assert.equal(await ast.getAttribute("aria-keyshortcuts"), "Delete");
    await tabTo(ast);
    const target = ast.locator(".representation-tree__row--focused");
    assert.equal(await target.textContent({ timeout: 3000 }), "Function AddOne.addOne");
    await expectFragmentFocus(ast, "Function AddOne.addOne. Direct match.");
    await page.keyboard.press("Shift+Tab");
    await expectFocus(jack);
    await expectFragmentFocus(jack, "Function addOne. Direct match.");
  });

  it("focuses both VM lines mapped to the return statement in Sum.jack", async () => {
    const page = await openExplorer();
    await page.getByRole("button", { name: /Example:/ }).press("Enter");
    await page.keyboard.press("ArrowDown");
    await page.keyboard.press("Enter");
    await page.getByRole("tab", { name: "Sum.jack" }).waitFor();
    const ast = page.getByRole("application", { name: "AST", exact: true });
    const vm = page.getByRole("application", { name: "VM", exact: true });
    await ast.focus();
    for (let row = 0; row < 27; row++) {
      await page.keyboard.press("ArrowDown");
    }
    await expectFragmentFocus(ast, "Return. No match.");
    await page.keyboard.press("Space");
    await tabTo(vm);
    await expectFragmentFocus(vm, "Instruction block. Direct match.");
    const marker = await vm.locator(".fragment-navigation-target").boundingBox();
    const lines = vm.locator(".cm-line");
    const push = lines.filter({ hasText: /^push local 0$/ }).last();
    const first = await push.boundingBox();
    const last = await lines.filter({ hasText: /^return$/ }).boundingBox();
    assert.ok(marker && first && last);
    assert.ok(Math.abs(marker.y - first.y) < 1);
    assert.ok(Math.abs(marker.y + marker.height - last.y - last.height) < 2);
    await page.keyboard.press("Shift+Tab");
    await expectFragmentFocus(ast, "Return. Direct match.");
    // The local variable is a separate target even while the return statement stays selected.
    await page.keyboard.press("ArrowDown");
    await tabTo(vm);
    await expectFragmentFocus(vm, "push local 0. Direct match.");
  });

  it("follows the current VM instruction into the AST and back until Escape", async () => {
    const page = await openExplorer();
    await loadCompilation(page, "os-standalone");
    const vm = page.getByRole("application", { name: "VM", exact: true });
    const ast = page.getByRole("application", { name: "AST", exact: true });
    await vm.press("ArrowRight");
    await page.keyboard.press("ArrowDown");
    await page.keyboard.press("ArrowDown");
    await expectFragmentFocus(vm, "push constant 2. No match.");
    await page.keyboard.press("Shift+Tab");
    await expectFocus(ast);
    await expectFragmentFocus(ast, "Integer 2. No match.");
    await tabTo(vm);
    await expectFragmentFocus(vm, "push constant 2. No match.");
    await page.keyboard.press("Escape");
    await expectFocus(vm);
    assert.equal(await panelBorder(vm), "solid");
    await page.keyboard.press("Shift+Tab");
    await expectFocus(ast);
    assert.equal(await ast.locator(".fragment-navigation-target").count(), 0);
  });

  it("announces the selected operator directly and its folded value as context", async ({
    task,
  }) => {
    const page = await openExplorer();
    await loadCompilation(page, "two-files");
    await page.getByRole("tab", { name: "Helper.jack", exact: true }).press("Enter");
    const source = page.getByRole("application", { name: "Jack", exact: true });
    await source.focus();
    // Visit the class, function, block, return, expression, left operand and operator.
    for (let step = 0; step < 7; step++) {
      await page.keyboard.press("ArrowRight");
    }
    await page.keyboard.press("Space");
    await page
      .locator('[aria-live="polite"]')
      .getByText("+. Direct match.", { exact: true })
      .waitFor({ state: "attached" });
    for (const [name, message] of [
      ["AST", "Operator Add. Direct match."],
      ["Optimized AST", "Integer 5. Related context."],
      ["Optimized Jack", "5. Related context."],
      ["VM", "push constant 5. Related context."],
    ]) {
      const viewer = page.getByRole("application", { name, exact: true });
      await tabTo(viewer);
      await expectFragmentFocus(viewer, message);
      // Only report runs need contrast ratios and an accessibility tree snapshot.
      if (import.meta.env.MODE !== "accessibility") {
        continue;
      }
      await recordOutline(
        task,
        name + " focus",
        viewer.locator(".fragment-navigation-target").first(),
      );
      // The folded integer provides the contextual match discussed in the evaluation.
      if (name === "Optimized AST") {
        Object.assign(task.meta, { announcement: await readAnnouncement(page, message) });
      }
    }

    const panels = page.locator(".representation-panels:visible");
    const scrollBefore = await panels.evaluate((row) => row.scrollLeft);
    await tabTo(page.getByRole("application", { name: "Hack", exact: true }));
    assert.equal(await panels.evaluate((row) => row.scrollLeft), scrollBefore);
    const binary = page.getByRole("application", { name: "Binary", exact: true });
    await tabTo(binary);
    const target = binary.locator(".fragment-navigation-target").first();
    await target.waitFor();
    await page.waitForFunction(
      (marker) => {
        const row = marker.closest(".representation-panels")!.getBoundingClientRect();
        const bounds = marker.getBoundingClientRect();
        return bounds.left >= row.left && bounds.right <= row.right;
      },
      await target.elementHandle(),
      { timeout: 3000 },
    );
  });

  for (const name of ["Hack", "Binary"]) {
    it("scrolls " + name + " by mouse without showing the keyboard focus frame", async () => {
      const page = await openExplorer();
      await loadCompilation(page, "two-files");
      await page.evaluate(() => document.fonts.ready);
      const viewer = page.getByRole("application", { name, exact: true });
      await viewer.scrollIntoViewIfNeeded();
      const track = await viewer.evaluate((element) => {
        const bounds = element.getBoundingClientRect();
        // Click inside the vertical track below the thumb, away from either arrow.
        const scrollbarWidth = bounds.width - element.clientWidth;
        return {
          width: scrollbarWidth,
          x: element.clientWidth + scrollbarWidth / 2,
          y: element.clientHeight * 0.8,
        };
      });
      assert.ok(track.width > 1, "The native scrollbar must be visible");
      await viewer.click({ position: { x: track.x, y: track.y } });
      await page.waitForFunction((element) => element.scrollTop > 0, await viewer.elementHandle());
      assert.equal(await panelBorder(viewer), "none");

      // A second mouse click must also hide a frame left by keyboard scrolling.
      await page.keyboard.press("PageUp");
      assert.equal(await panelBorder(viewer), "solid");
      await viewer.click({ position: { x: track.x, y: track.y } });
      assert.equal(await panelBorder(viewer), "none");
    });
  }

  it("reaches and scrolls both machine views from the keyboard on a narrow screen", async () => {
    const page = await openExplorer(320);
    await loadCompilation(page, "two-files");
    await page.getByRole("button", { name: "Next representation" }).focus();
    for (const name of ["Jack", "AST", "VM"]) {
      await tabTo(page.getByRole("application", { name, exact: true }));
    }
    for (const name of ["Hack", "Binary"]) {
      const viewer = page.getByRole("application", { name, exact: true });
      await tabTo(viewer);
      await page.keyboard.press("PageDown");
      await page.waitForFunction((element) => element.scrollTop > 0, await viewer.elementHandle());
      await page.keyboard.press("PageUp");
      await page.waitForFunction(
        (element) => element.scrollTop === 0,
        await viewer.elementHandle(),
      );
    }
  });

  it("restores keyboard focus when closing the compact menu and optimization settings", async () => {
    const page = await openExplorer(320);
    const menu = page.getByRole("button", { name: "Header menu" });
    await tabTo(menu);
    await page.keyboard.press("Enter");
    await tabTo(page.getByRole("button", { name: "Open files" }));
    await tabTo(page.getByRole("button", { name: /^Compiler:/ }));
    const settings = page.getByRole("button", { name: "Optimizations" });
    await tabTo(settings);
    await page.keyboard.press("Enter");
    const folding = page.getByRole("checkbox", { name: "Constant Folding" });
    await tabTo(folding);
    await page.keyboard.press("Space");
    assert.equal(await folding.isChecked(), true);
    await page.keyboard.press("Escape");
    await expectFocus(settings);
    await page.keyboard.press("Escape");
    await expectFocus(menu);
    assert.equal(await menu.getAttribute("aria-expanded"), "false");
  });

  it("uses equal square controls for representations, commands and leaving the editor", async () => {
    const page = await openExplorer(390);
    async function size(name: string) {
      const bounds = await page.getByRole("button", { name, exact: true }).boundingBox();
      assert.ok(bounds);
      return [bounds.width, bounds.height];
    }

    await page.getByRole("button", { name: "Next representation" }).click();
    const previous = await size("Previous representation");
    const next = await size("Next representation");
    await page.getByRole("button", { name: "Header menu" }).click();
    await page.getByRole("button", { name: "Mappings" }).click();
    await page.getByRole("button", { name: "Next VM command" }).click();
    const exit = await size("Back to compiler");
    assert.equal(exit[0], exit[1]);
    assert.deepEqual(previous, exit);
    assert.deepEqual(next, exit);
    assert.deepEqual(await size("Previous VM command"), exit);
    assert.deepEqual(await size("Next VM command"), exit);
  });

  it("closes the compact header and keeps the selected VM command visible", async () => {
    const page = await openExplorer(320);
    await page.setViewportSize({ width: 320, height: 568 });
    const menu = page.getByRole("button", { name: "Header menu" });
    await tabTo(menu);
    await page.keyboard.press("Enter");
    const mappings = page.getByRole("button", { name: "Mappings" });
    await mappings.press("Enter");

    await expectFocus(page.getByRole("button", { name: "Back to compiler" }));
    assert.equal(await menu.getAttribute("aria-expanded"), "false");
    for (const name of ["Import mappings", "Export mappings", "Delete mappings"]) {
      await tabTo(page.getByRole("button", { name }));
    }
    const commands = page.getByTitle("VM commands");
    await tabTo(commands);
    await page.keyboard.press("Enter");
    await expectFocus(page.getByRole("button", { name: "add Empty" }));
    await page.keyboard.press("ArrowDown");
    const selected = page.getByRole("button", { name: "sub Empty" });
    await expectFocus(selected);
    assert.equal(
      await selected.evaluate((option) => {
        const bounds = option.getBoundingClientRect();
        return [bounds.top + 1, bounds.bottom - 1].every((y) =>
          option.contains(document.elementFromPoint(bounds.left + bounds.width / 2, y)),
        );
      }),
      true,
    );
    await page.keyboard.press("Enter");
    await expectFocus(commands);
    assert.equal(await commands.innerText(), "sub");
    await page.getByRole("button", { name: "Previous VM command" }).press("Enter");
    await expectFocus(commands);
    assert.equal(await commands.innerText(), "add");
    assert.equal(await page.getByRole("button", { name: "Previous VM command" }).count(), 0);
  });

  it("keeps the editor and validation below the same compact toolbar", async () => {
    const page = await openExplorer(320);
    await page.setViewportSize({ width: 320, height: 568 });
    await page.getByRole("button", { name: "Header menu" }).click();
    await page.getByRole("button", { name: "Mappings" }).click();
    const commands = page.getByTitle("VM commands");
    await commands.press("Enter");
    await page.keyboard.press("End");
    await page.keyboard.press("Enter");
    const editor = page.getByRole("textbox", { name: "Hack template for return" });
    await editor.pressSequentially("@0");
    const validate = page.getByRole("button", { name: "Validate mapping" });
    for (const height of [568, 320]) {
      await page.setViewportSize({ width: 320, height });
      const option = await commands.boundingBox();
      const input = await editor.boundingBox();
      const action = await validate.boundingBox();
      assert.ok(option && input && action);
      assert.ok(option.y + option.height <= input.y && input.y < action.y);
      assert.equal(await page.getByRole("button", { name: "Next VM command" }).count(), 0);
      assert.ok(action.y + action.height <= height);
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), 320);
    }
  });

  it("opens a failed draft from mobile validation and keeps it when widening the editor", async () => {
    const page = await openExplorer(390);
    await page.getByRole("button", { name: "Header menu" }).click();
    await page.getByRole("button", { name: "Mappings" }).click();
    const draft = page.getByRole("textbox", { name: "Hack template for add" });
    await draft.pressSequentially("@0");
    await page.getByRole("button", { name: "Next VM command" }).click();
    await page.route("**/api/mappings/vm-hack/validate", (route) => route.fulfill({ status: 500 }));
    await page.getByRole("button", { name: "Validate All" }).press("Enter");
    await page.getByRole("button", { name: "Open add" }).press("Enter");
    assert.equal(await draft.innerText(), "@0");
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.getByRole("option", { name: "add Unapproved", selected: true }).waitFor();
    await page.getByText("First failure for add.").waitFor();
    assert.equal(await draft.innerText(), "@0");
  });

  it("reaches the source, expands a selection and clears it from the tree", async () => {
    const page = await openExplorer();
    for (const name of [
      "Open files",
      "Compiler: Jack",
      "Optimizations",
      "Mappings",
      "Example: Add one",
    ]) {
      await tabTo(page.getByRole("button", { name, exact: true }));
    }
    const tab = page.getByRole("tab", { name: "AddOne.jack" });
    await tabTo(tab);
    assert.equal(await tab.evaluate((element) => getComputedStyle(element).outlineStyle), "solid");
    await tabTo(page.getByRole("application", { name: "Jack" }));
    await page.keyboard.press("ArrowRight");
    await page.keyboard.press("ArrowRight");
    await page.keyboard.press("Space");
    await page
      .getByText("Function addOne. Direct match.", { exact: true })
      .first()
      .waitFor({ state: "attached" });
    const vm = page.getByRole("region", { name: "VM", exact: true });
    await vm.locator(".fragment-highlight").first().waitFor();
    await page.keyboard.press("Space");
    await page
      .getByText("Class AddOne. Direct match.", { exact: true })
      .first()
      .waitFor({ state: "attached" });
    await tabTo(page.getByRole("application", { name: "AST" }));
    await page.keyboard.press("Escape");
    assert.ok(await vm.locator(".fragment-highlight").first().isVisible());
    await page.keyboard.press("Escape");
    await vm.locator(".fragment-highlight").first().waitFor({ state: "hidden" });
    const vmViewer = page.getByRole("application", { name: "VM" });
    await tabTo(vmViewer);
    assert.equal(await vmViewer.getAttribute("aria-keyshortcuts"), "Delete");
    assert.equal(await vmViewer.locator(".fragment-navigation-target").count(), 0);
    await page.keyboard.press("Shift+Tab");
    await expectFocus(page.getByRole("application", { name: "AST" }));
  });

  for (const width of [320, 768]) {
    it("brings each focused representation into view at " + width + " CSS pixels", async () => {
      const page = await openExplorer(width);
      await tabTo(page.getByRole("button", { name: "Header menu" }));
      await tabTo(page.getByRole("tab", { name: "AddOne.jack" }));
      if (width === 320) {
        await tabTo(page.getByTitle("Show representation"));
        await tabTo(page.getByRole("button", { name: "Next representation" }));
      }
      for (const name of ["Jack", "AST", "VM"]) {
        await tabTo(page.getByRole("application", { name, exact: true }));
      }
      await page.keyboard.press("Shift+Tab");
      await expectFocus(page.getByRole("application", { name: "AST" }));
    });
  }

  for (const width of [320, 768, 1440]) {
    it(
      "reaches the Jack, comparison and Pascal views at " + width + " CSS pixels",
      async ({ task }) => {
        const routes = [];
        const height = width === 320 ? 568 : 900;
        for (const [scenario, names] of keyboardRoutes) {
          const page = await openExplorer();
          await openRoute(page, scenario, width, height);
          await followFragments(page, names);
          routes.push({ scenario, width, height, names });
        }
        Object.assign(task.meta, { routes });
      },
    );
  }

  it("keeps fragments visible when zoom leaves little height below the header", async () => {
    const page = await openExplorer(314);
    await page.setViewportSize({ width: 314, height: 195 });
    await page.getByRole("application", { name: "Jack" }).press("ArrowRight");
    for (const name of ["AST", "VM"]) {
      await page.keyboard.press("Tab");
      const viewer = page.getByRole("application", { name, exact: true });
      const marker = viewer.locator(".fragment-navigation-target").first();
      await marker.waitFor({ timeout: 3000 });
      await page.waitForFunction(
        (node) => {
          const bounds = node.getBoundingClientRect();
          const center = document.elementFromPoint(bounds.left + 10, bounds.top + 8);
          return node.closest('[role="application"]')?.contains(center);
        },
        await marker.elementHandle(),
        { timeout: 3000 },
      );
    }
  });

  it("keeps one tab stop and moves focus to the surviving neighbor on Delete", async () => {
    const page = await openExplorer();
    await loadCompilation(page, "two-files");
    const tabs = page.getByRole("tab");
    await tabs.first().press("ArrowRight");
    assert.deepEqual(
      await tabs.evaluateAll((items) => items.map((item) => item.tabIndex)),
      [-1, 0, -1],
    );
    await page.keyboard.press("Shift+Delete");
    assert.equal(await tabs.count(), 3);
    await page.keyboard.press("Delete");
    await expectFocus(
      page.getByRole("tab", { name: "Optimizations: Helper.jack", selected: true }),
    );
    await page.keyboard.press("Delete");
    await expectFocus(page.getByRole("tab", { name: "Main.jack", selected: true }));
    await page.keyboard.press("Delete");
    assert.equal(await tabs.count(), 1);
    assert.equal(await tabs.first().getAttribute("aria-keyshortcuts"), null);
  });

  it("gives tabs and panels a 44 pixel close target and keeps the active tab selected", async () => {
    const page = await openExplorer();
    await loadCompilation(page, "two-files");
    const close = page.getByTitle("Close Helper.jack tab", { exact: true });
    const hide = page.getByRole("button", { name: "Hide Jack panel" });
    for (const target of [close, hide]) {
      const bounds = await target.boundingBox();
      assert.ok(bounds && bounds.width >= 44 && bounds.height >= 44);
    }
    await close.click({ position: { x: 2, y: 2 } });
    assert.equal(await page.getByRole("tab", { name: "Helper.jack", exact: true }).count(), 0);
    await page.getByRole("tab", { name: "Main.jack", selected: true, exact: true }).waitFor();
    await hide.click({ position: { x: 42, y: 42 } });
    assert.equal(await page.getByRole("application", { name: "Jack", exact: true }).count(), 0);
  });

  it("switches source files in both directions and exposes the selected panel", async () => {
    const page = await openExplorer();
    await loadCompilation(page, "two-files");
    await page.getByRole("tab", { name: "Main.jack", exact: true }).focus();
    for (const [key, name] of [
      ["ArrowRight", "Helper.jack"],
      ["ArrowLeft", "Main.jack"],
    ]) {
      await page.keyboard.press(key);
      await expectFocus(page.getByRole("tab", { name, selected: true, exact: true }));
      const panel = page.getByRole("tabpanel", { name, exact: true });
      await panel.getByRole("application", { name: "Binary" }).waitFor();
      assert.match(
        await panel.getByRole("application", { name: "Jack", exact: true }).innerText(),
        new RegExp("class " + name.split(".")[0]),
      );
    }
  });

  it.each([
    { panel: "AST before", label: "Keyword True", change: "Removed", arrows: 6, key: "Enter" },
    { panel: "Optimized Jack after", label: "1", change: "Added", arrows: 7, key: "Space" },
  ])(
    "announces $change on a child during navigation and selection in $panel",
    async ({ panel, label, change, arrows, key }) => {
      const page = await openExplorer();
      await loadCompilation(page, "optimization-control-flow");
      await page.getByRole("tab", { name: "Optimizations: Main.jack" }).click();
      const viewer = page.getByRole("application", { name: panel, exact: true });
      const selection = page.getByRole("tabpanel").locator(':scope > [aria-live="polite"]');

      // Visit the condition inside the removed branch or the literal inside the added assignment.
      await viewer.focus();
      for (let index = 0; index < arrows; index++) {
        await page.keyboard.press("ArrowRight");
      }
      const preview = `${label}. No match. ${change}.`;
      await expectFragmentFocus(viewer, preview);
      await readAnnouncement(page, preview);

      await page.keyboard.press(key);
      const confirmed = `${label}. Direct match. ${change}.`;
      assert.equal(await selection.textContent(), confirmed);
      assert.equal(await viewer.locator('[aria-live="polite"]').textContent(), "");
      await readAnnouncement(page, confirmed);

      await page.getByRole("option", { name: /2\. Constant Propagation/ }).click();
      assert.equal(await selection.textContent(), `${label}. Direct match.`);
    },
  );

  it("keeps the active step accessible and distinguishes replacement from removal", async () => {
    const page = await openExplorer();
    await loadCompilation(page, "optimization-control-flow");
    await page.getByRole("tab", { name: "Main.jack", exact: true }).focus();
    await page.keyboard.press("ArrowRight");

    const steps = page.getByRole("listbox", { name: "Optimization steps" });
    await tabTo(steps);
    for (const [name, targetState] of [
      [/2\. Constant Propagation Replace 'x' with '2'/, "visible"],
      [/3\. Dead Assignment Elimination Remove the assignment to 'x'/, "hidden"],
    ] as const) {
      await page.keyboard.press("ArrowDown");
      const selected = steps.getByRole("option", { name, selected: true });
      await selected.waitFor();
      assert.equal(
        await steps.getAttribute("aria-activedescendant"),
        await selected.getAttribute("id"),
      );
      await page
        .getByRole("tabpanel")
        .locator(".tree-highlight-layer__region.optimization-change--before")
        .first()
        .waitFor();
      const replacement = page
        .getByRole("tabpanel")
        .locator(".tree-highlight-layer__region.optimization-change--after")
        .first();
      await replacement.waitFor({ state: targetState });
    }
  });

  it("reveals list endpoints and searches by rule or command prefix", async () => {
    const page = await openExplorer();
    await loadCompilation(page, "optimization-control-flow");
    await page.getByRole("tab", { name: "Main.jack", exact: true }).press("End");
    const steps = page.getByRole("listbox", { name: "Optimization steps" });
    await tabTo(steps);
    await page.keyboard.press("End");
    await steps.getByRole("option", { selected: true, name: /^4\./ }).waitFor();
    await page.keyboard.press("Home");
    await steps.getByRole("option", { selected: true, name: /^1\./ }).waitFor();
    await page.keyboard.type("con");
    await steps.getByRole("option", { selected: true, name: /^2\. Constant/ }).waitFor();

    await page.getByRole("button", { name: "Mappings" }).press("Enter");
    await expectFocus(page.getByRole("button", { name: "Back to compiler" }));
    const commands = page.getByRole("listbox", { name: "VM commands" });
    await commands.press("End");
    const last = commands.getByRole("option", { selected: true, name: "return Empty" });
    await last.waitFor();
    assert.ok(
      await last.evaluate(
        (option) =>
          option.getBoundingClientRect().bottom <=
          option.closest('[role="listbox"]')!.getBoundingClientRect().bottom,
      ),
    );
    await page.keyboard.press("Home");
    await commands.getByRole("option", { selected: true, name: "add Empty" }).waitFor();
    await page.keyboard.type("pop");
    await commands.getByRole("option", { selected: true, name: /^pop local/ }).waitFor();
    await expectFocus(commands);
  });

  it("matches multiword prefixes after clicking a list option and recovers from a miss", async () => {
    const page = await openExplorer();
    await loadCompilation(page, "optimization-control-flow");
    await page.getByRole("tab", { name: "Optimizations: Main.jack" }).click();
    const steps = page.getByRole("listbox", { name: "Optimization steps" });
    await steps.getByRole("option").first().click();
    await page.keyboard.type("constant p");
    assert.match(
      await steps.getByRole("option", { selected: true }).innerText(),
      /^2\. Constant Propagation/,
    );

    await page.getByRole("button", { name: "Mappings" }).click();
    const commands = page.getByRole("listbox", { name: "VM commands" });
    await commands.getByRole("option", { name: "add Empty" }).click();
    await page.keyboard.type("push local");
    const selected = commands.getByRole("option", { selected: true });
    assert.match(await selected.innerText(), /^push local/);
    await page.keyboard.press("Home");
    await page.keyboard.type("xsub");
    assert.match(await selected.innerText(), /^sub/);
  });

  it("returns focus after cancelling deletion and lets the keyboard leave the mapping editor", async () => {
    const page = await openExplorer();
    await page.getByRole("button", { name: "Mappings" }).press("Enter");
    const remove = page.getByRole("button", { name: "Delete mappings" });
    await remove.press("Enter");
    const dialog = page.getByRole("dialog", { name: "Delete mappings?" });
    await expectFocus(dialog.getByRole("button", { name: "Export mappings" }));
    await tabTo(dialog.getByRole("button", { name: "Cancel" }));
    await tabTo(dialog.getByRole("button", { name: "Confirm delete" }));
    await page.keyboard.press("Shift+Tab");
    await expectFocus(dialog.getByRole("button", { name: "Cancel" }));
    await page.keyboard.press("Escape");
    await expectFocus(remove);
    await tabTo(page.getByRole("listbox", { name: "VM commands" }));
    const editor = page.getByRole("textbox", { name: "Hack template for add" });
    await tabTo(editor);
    const hintId = await editor.getAttribute("aria-describedby");
    assert.ok(hintId);
    assert.equal(
      await page.getByText("Press Esc then Tab to leave the editor.").getAttribute("id"),
      hintId,
    );
    await page.keyboard.type("@0");
    await page.keyboard.press("Escape");
    const validate = page.getByRole("button", { name: "Validate mapping", exact: true });
    await tabTo(validate);
    await page.route("**/api/mappings/vm-hack/validate", (route) => route.fulfill({ status: 500 }));
    await page.keyboard.press("Enter");
    await page.getByRole("alert").waitFor();
    await expectFocus(validate);
    await tabTo(page.getByRole("button", { name: "Validate All" }));
  });
});
