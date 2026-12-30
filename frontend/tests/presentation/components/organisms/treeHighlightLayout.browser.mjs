import assert from "node:assert/strict";
import { after, before, describe, it } from "node:test";
import { chromium } from "playwright-core";
import { createServer } from "vite";
import { assertSameBoxes, measureBoxes } from "../../support/selectionGeometry.mjs";

const fixtureModule = "/tree-highlight-fixture.mjs";

describe("AST highlight layout in Chromium", { timeout: 30_000 }, () => {
  let server;
  let browser;
  let page;

  before(async () => {
    server = await createServer({
      server: { host: "127.0.0.1", port: 0 },
      cacheDir: "node_modules/.vite-tree-highlight-test",
      logLevel: "silent",
      plugins: [treeFixture()],
    });
    await server.listen();
    browser = await chromium.launch({
      channel: process.platform === "win32" ? "msedge" : undefined,
    });
    page = await browser.newPage();
    const body = await server.transformIndexHtml(
      "/tree-highlight-test",
      "<!doctype html><html><head></head><body><div id='fixture' style='display:flex;flex-direction:column;width:400px;height:180px'></div></body></html>",
    );
    await page.route("**/tree-highlight-test", (route) =>
      route.fulfill({ contentType: "text/html", body }),
    );
  });

  after(async () => {
    try {
      await browser?.close();
    } finally {
      await server?.close();
    }
  });

  async function mount(root, kind, fragmentIds) {
    await page.goto(`http://127.0.0.1:${server.httpServer.address().port}/tree-highlight-test`);
    await page.evaluate(
      async ({ modulePath, rootNode, selection, selectedIds }) =>
        (await import(modulePath)).mount(rootNode, selection, selectedIds),
      { modulePath: fixtureModule, rootNode: root, selection: kind, selectedIds: fragmentIds },
    );
    const regions = page.locator(`.tree-highlight-layer--${kind} .tree-highlight-layer__region`);
    await regions.first().waitFor();
    return regions;
  }

  function row(label) {
    return page
      .locator(".representation-tree__row")
      .filter({ has: page.getByText(label, { exact: true }) });
  }

  async function mountKeyboard(root, contextParentId = null) {
    await page.goto(`http://127.0.0.1:${server.httpServer.address().port}/tree-highlight-test`);
    await page.evaluate(
      async ({ modulePath, root: rootNode, contextParentId: mappedParentId }) =>
        (await import(modulePath)).mountKeyboard(rootNode, mappedParentId),
      { modulePath: fixtureModule, root, contextParentId },
    );
    await page.getByRole("application", { name: "AST" }).waitFor();
    await page.keyboard.press("Tab");
    await page.keyboard.press("ArrowDown");
    await page.locator(".fragment-navigation-target").first().waitFor();
  }

  async function mountWorkbench(root) {
    await page.goto(`http://127.0.0.1:${server.httpServer.address().port}/tree-highlight-test`);
    await page.evaluate(
      async ({ modulePath, root: rootNode }) => (await import(modulePath)).mountWorkbench(rootNode),
      { modulePath: fixtureModule, root },
    );
  }

  async function confirmKeyboardSelection(fragmentId) {
    assert.equal(
      await page
        .locator(".representation-tree-viewport .fragment-navigation-target")
        .first()
        .evaluate((element) => getComputedStyle(element).outlineStyle),
      "solid",
    );
    const direct = await measureBoxes(
      page.locator(".tree-highlight-layer--navigation .fragment-navigation-target"),
    );
    const previewBoxes = await measureBoxes(
      page.locator(".tree-highlight-layer--preview-direct .tree-highlight-layer__region"),
    );
    const contextual = await measureBoxes(
      page.locator(".tree-highlight-layer--preview-contextual .tree-highlight-layer__region"),
    );
    await page.keyboard.press("Space");
    await page.waitForFunction(
      (id) => document.querySelector("[data-selected-fragment]").dataset.selectedFragment === id,
      fragmentId,
    );
    const selection = page.locator(".tree-highlight-layer--direct .tree-highlight-layer__region");
    await selection.first().waitFor();
    assertSameBoxes(previewBoxes, await measureBoxes(selection));
    assertSameBoxes(
      direct,
      await measureBoxes(
        page.locator(".tree-highlight-layer--navigation .fragment-navigation-target"),
      ),
    );
    assertSameBoxes(
      contextual,
      await measureBoxes(
        page.locator(".tree-highlight-layer--contextual .tree-highlight-layer__region"),
      ),
    );
    return direct;
  }

  it("keeps one indentation element per row while spacing guides by depth", async () => {
    // Arrange
    const root = node("root", "Class Main", [node("if", "If", [node("return", "Return")])]);

    // Act
    await mount(root, "direct", ["if"]);
    const firstLevel = row("If").locator(".representation-tree__indent-guide");
    const secondLevel = row("Return").locator(".representation-tree__indent-guide");

    // Assert
    assert.equal(await firstLevel.count(), 1);
    assert.equal(await secondLevel.count(), 1);
    const guideWidth = (await firstLevel.boundingBox()).width;
    assert.ok(guideWidth > 0);
    assert.equal((await secondLevel.boundingBox()).width, 2 * guideWidth);
  });

  it("outlines the selected subtree at its icon and label bounds", async () => {
    const root = node("root", "Class Main", [
      node("if", "If", [node("string", 'String "a much longer value"')]),
      node("return", "Return"),
    ]);
    await mountKeyboard(root);
    await page.keyboard.press("ArrowDown");
    await page.waitForFunction(
      () => document.querySelector("[data-preview-fragment]").dataset.previewFragment === "if",
    );
    const boxes = await confirmKeyboardSelection("if");
    const icon = await row("If").locator(".representation-tree__icon").boundingBox();
    const label = await row('String "a much longer value"')
      .locator(".representation-tree__label")
      .boundingBox();
    const firstRow = await row("If").boundingBox();
    const nextRow = await row("Return").boundingBox();
    assert.equal(boxes.length, 1);
    closeTo(boxes[0].x, icon.x - 3);
    closeTo(boxes[0].x + boxes[0].width, label.x + label.width + 3);
    closeTo(boxes[0].y, firstRow.y);
    closeTo(boxes[0].y + boxes[0].height, nextRow.y);
    assert.equal(
      await row("If")
        .locator(".representation-tree__label")
        .evaluate((element) => getComputedStyle(element).outlineStyle),
      "none",
    );
  });

  it("shows every keyboard step inside a selected statement before reaching If", async () => {
    const root = node("root", "Function value", [
      node(
        "local",
        "Local int result",
      ),
      node("statements", "Statements", [
        node("let", "Let", [
          node(
            "target",
            "Target result",
          ),
          node("expression", "Binary expression", [
            node("one", "Integer 1"),
            node("operator", "Operator Add"),
            node("two", "Integer 2"),
            node("three", "Integer 3"),
            node("four", "Integer 4"),
          ]),
        ]),
        node(
          "if",
          "If",
          [node("true", "Keyword True")],
        ),
      ]),
    ]);
    await mountKeyboard(root);
    for (let step = 0; step < 3; step++) {
      await page.keyboard.press("ArrowDown");
    }
    await page.keyboard.press("Space");
    await page.waitForFunction(
      () => document.querySelector("[data-selected-fragment]").dataset.selectedFragment === "let",
    );
    for (const label of [
      "Target result",
      "Binary expression",
      "Integer 1",
      "Operator Add",
      "Integer 2",
      "Integer 3",
      "Integer 4",
      "If",
    ]) {
      await page.keyboard.press("ArrowDown");
      const focusedLabel = page.locator(
        ".representation-tree__row--focused .representation-tree__label",
      );
      assert.equal(await focusedLabel.textContent(), label);
      assert.equal(
        await focusedLabel.evaluate((element) => getComputedStyle(element).textDecorationLine),
        "underline",
      );
      const [outline] = await measureBoxes(
        page.locator(".tree-highlight-layer--navigation .fragment-navigation-target"),
      );
      closeTo(outline.y, (await row(label).boundingBox()).y);
      assert.equal(
        await page.locator("[data-selected-fragment]").getAttribute("data-selected-fragment"),
        "let",
      );
    }
  });

  it("follows successive parent selections and removes keyboard outlines for a mouse preview", async () => {
    const root = node("root", "Class Main", [
      node("block", "If", [node("statement", "Let x = 1")]),
      node("return", "Return"),
    ]);
    await mountKeyboard(root);
    await page.keyboard.press("ArrowDown");
    await page.keyboard.press("ArrowDown");
    await confirmKeyboardSelection("statement");
    await page.waitForFunction(
      () => document.querySelector("[data-preview-fragment]").dataset.previewFragment === "block",
    );
    await confirmKeyboardSelection("block");
    await page.waitForFunction(
      () => document.querySelector("[data-preview-fragment]").dataset.previewFragment === "root",
    );
    await confirmKeyboardSelection("root");
    await row("Return").locator(".representation-tree__label").hover();
    await page.waitForFunction(() => !document.querySelector(".fragment-navigation-target"));
    await page.keyboard.press("ArrowUp");
    await page.locator(".fragment-navigation-target").first().waitFor();
    await page.keyboard.press("Tab");
    await page.waitForFunction(() => !document.querySelector(".fragment-navigation-target"));
  });

  it("keeps enclosing tree context out of the keyboard target", async () => {
    const root = node("root", "Class Main", [
      node("block", "If", [node("statement", "Let x = 1")]),
      node("return", "Return"),
    ]);
    await mountKeyboard(root, "root");
    await page.keyboard.press("ArrowDown");
    const contextual = page.locator(
      ".tree-highlight-layer--preview-contextual .tree-highlight-layer__region",
    );
    await contextual.waitFor();
    const contextBoxes = await measureBoxes(contextual);
    const boxes = await confirmKeyboardSelection("block");
    assert.equal(boxes.length, 1);
    assert.equal(contextBoxes.length, 1);
    const first = await row("If").boundingBox();
    const rootRow = await row("Class Main").boundingBox();
    const last = await row("Return").boundingBox();
    closeTo(boxes[0].y, first.y);
    closeTo(contextBoxes[0].y, rootRow.y);
    closeTo(contextBoxes[0].y + contextBoxes[0].height, last.y + last.height);
  });

  it("uses keyboard selection boxes in the explorer and its optimization comparison", async () => {
    const root = node("root", "Class Main", [
      node("block", "If", [node("statement", "Let x = 1")]),
      node("return", "Return"),
    ]);
    await mountWorkbench(root);
    const explorer = page.getByRole("application", { name: "AST", exact: true });
    await explorer.waitFor();
    for (const viewer of [
      explorer,
      page.getByRole("application", { name: "AST before", exact: true }),
    ]) {
      if (viewer !== explorer) {
        await page.getByRole("tab", { name: "Optimizations: Main.jack", exact: true }).click();
        await viewer.waitFor();
        // Confirm the shared selection before measuring a fresh keyboard selection.
        const selectedBlock = viewer.locator(
          ".tree-highlight-layer--direct .tree-highlight-layer__region",
        );
        await selectedBlock.waitFor();
        await page.keyboard.press("Escape");
        await selectedBlock.waitFor({ state: "detached" });
      }
      await page.keyboard.press("Tab");
      await viewer.focus();
      await page.keyboard.press("ArrowDown");
      await page.keyboard.press("ArrowDown");
      await viewer.locator(".fragment-navigation-target").first().waitFor();
      const direct = await measureBoxes(
        viewer.locator(".tree-highlight-layer--navigation .fragment-navigation-target"),
      );
      const contextual = await measureBoxes(
        viewer.locator(".tree-highlight-layer--preview-contextual .tree-highlight-layer__region"),
      );
      await page.keyboard.press("Space");
      const selection = viewer.locator(
        ".tree-highlight-layer--direct .tree-highlight-layer__region",
      );
      await selection.first().waitFor();
      assertSameBoxes(direct, await measureBoxes(selection));
      assertSameBoxes(
        contextual,
        await measureBoxes(
          viewer.locator(".tree-highlight-layer--contextual .tree-highlight-layer__region"),
        ),
      );
    }
    await page.getByRole("tab", { name: "Main.jack", exact: true }).click();
    assert.equal(
      await page.locator(".optimization-comparison__panels .fragment-navigation-target").count(),
      0,
    );
  });

  it("clears a clicked AST operator and its optimized AST context with Escape", async () => {
    await mountWorkbench(node("root", "Class Main", [node("operator", "Operator Add")]));
    const ast = page.getByRole("application", { name: "AST", exact: true });
    const optimizedAst = page.getByRole("application", { name: "Optimized AST", exact: true });
    const selection = ast.locator(".tree-highlight-layer--direct .tree-highlight-layer__region");
    const context = optimizedAst.locator(
      ".tree-highlight-layer--contextual .tree-highlight-layer__region",
    );
    await ast.getByText("Operator Add", { exact: true }).click();
    await selection.waitFor();
    await context.waitFor();
    const announcement = page.getByRole("tabpanel").locator(':scope > [aria-live="polite"]');
    assert.notEqual(await announcement.textContent(), "");

    await page.keyboard.press("Escape");

    await selection.waitFor({ state: "detached" });
    await context.waitFor({ state: "detached" });
    assert.equal(await announcement.textContent(), "");
  });

  it("shows the AST panel focus after Escape only when the tree was used with the keyboard", async () => {
    await mountWorkbench(node("root", "Class Main", [node("operator", "Operator Add")]));
    const ast = page.getByRole("application", { name: "AST", exact: true });
    const selection = ast.locator(".tree-highlight-layer--direct .tree-highlight-layer__region");
    const focusBorderStyle = () =>
      ast.evaluate(
        (tree) => getComputedStyle(tree.closest(".representation-panel"), "::after").borderTopStyle,
      );

    await ast.getByText("Operator Add", { exact: true }).click();
    await selection.waitFor();
    await page.keyboard.press("Escape");
    await selection.waitFor({ state: "detached" });

    assert.equal(await focusBorderStyle(), "none");
    assert.equal(await ast.evaluate((tree) => tree === document.activeElement), true);

    await page.keyboard.press("ArrowUp");
    await page.keyboard.press("Space");
    await selection.waitFor();
    await page.keyboard.press("Escape");
    assert.equal(await focusBorderStyle(), "solid");
    await page.keyboard.press("Escape");
    await selection.waitFor({ state: "detached" });

    assert.equal(await focusBorderStyle(), "solid");
  });

  it("keeps subtree keyboard geometry stable while its widest row is virtualized", async () => {
    const longestLabel = `String ${"value ".repeat(12)}end`;
    const root = node("root", "Class Main", [
      ...Array.from({ length: 100 }, (_, index) => node(`short-${index}`, `Node ${index}`)),
      node("long", longestLabel),
    ]);
    await mountKeyboard(root);
    assert.equal(await row(longestLabel).count(), 0);
    const initial = await measureBoxes(page.locator(".fragment-navigation-target"));
    const scrollLeft = await page.getByRole("application").evaluate((viewport) => {
      viewport.scrollTo({ top: viewport.scrollHeight, left: 35 });
      return viewport.scrollLeft;
    });
    await row(longestLabel).waitFor();
    const boxes = await confirmKeyboardSelection("root");
    assert.equal(await row("Class Main").count(), 0);
    const label = await row(longestLabel).locator(".representation-tree__label").boundingBox();
    closeTo(boxes[0].x + boxes[0].width, label.x + label.width + 3);
    closeTo(boxes[0].width, initial[0].width);
    closeTo(boxes[0].x, initial[0].x - scrollLeft);
    assert.ok(scrollLeft > 0);
  });

  it("announces fragments without row roles and keeps the viewer name on the viewport", async () => {
    const root = node("root", "Class Main", [node("return", "Return")]);
    await mount(root, "contextual", ["return"]);

    await page.keyboard.press("Tab");
    const viewport = page.getByRole("application", { name: "AST" });
    const announcement = page.locator('[aria-live="polite"]');
    assert.equal(await announcement.textContent(), "Return. Related context.");

    const accessibility = await page.context().newCDPSession(page);
    try {
      const { nodes } = await accessibility.send("Accessibility.getFullAXTree");
      assert.equal(
        nodes.some(({ role }) => role?.value === "group"),
        false,
      );
      assert.equal(
        nodes.some(({ name }) => name?.value === "Return. Related context."),
        true,
      );
      const tree = nodes.find(({ role }) => role?.value === "application");
      assert.equal(tree?.name?.value, "AST");
      assert.equal(tree?.description?.value, undefined);
    } finally {
      await accessibility.detach();
    }

    await page.keyboard.press("ArrowUp");
    assert.equal(await announcement.textContent(), "Class Main. No match.");
    assert.equal(await viewport.evaluate((element) => document.activeElement === element), true);
    assert.equal(await viewport.getAttribute("aria-label"), "AST");
    await row("Return").click();
    assert.equal(await announcement.textContent(), "");
  });

  it("announces the inherited direct match when entering a highlighted block", async () => {
    const root = node("root", "Class Main", [node("return", "Return"), node("let", "Let")]);
    await mount(root, "direct", ["root"]);
    await page.keyboard.press("Tab");

    assert.equal(await page.locator('[aria-live="polite"]').textContent(), "Return. Direct match.");
  });

  it("joins selected subtrees at their icon and label bounds and keeps other rows free", async () => {
    const root = node("root", "Class Main", [
      node("if", "If", [node("string", 'String "語🙂"')]),
      node("return", "Return"),
      node("gap", "Unselected node with a much longer label"),
      node("last", "Last"),
    ]);
    const boxes = await mount(root, "direct", ["if", "return", "last"]);

    assert.equal(await boxes.count(), 2);
    const firstBox = await boxes.nth(0).boundingBox();
    const lastBox = await boxes.nth(1).boundingBox();
    const firstIcon = await row("If").locator(".representation-tree__icon").boundingBox();
    const widestLabel = await row('String "語🙂"')
      .locator(".representation-tree__label")
      .boundingBox();
    const gap = await row("Unselected node with a much longer label").boundingBox();
    closeTo(firstBox.x, firstIcon.x - 3);
    closeTo(firstBox.x + firstBox.width, widestLabel.x + widestLabel.width + 3);
    closeTo(firstBox.y + firstBox.height, gap.y);
    closeTo(lastBox.y, gap.y + gap.height);
    assert.ok(lastBox.width < firstBox.width);
  });

  it("uses the widest selected label even when its row is virtualized", async () => {
    const longestLabel = `String ${"value ".repeat(12)}end`;
    const root = node("root", "Class Main", [
      ...Array.from({ length: 100 }, (_, index) => node(`short-${index}`, `Node ${index}`)),
      node("long", longestLabel),
    ]);
    const boxes = await mount(root, "contextual", ["root"]);
    const longest = row(longestLabel);
    assert.equal(await longest.count(), 0);
    const initialBox = await boxes.first().boundingBox();

    await page.getByRole("application").evaluate((viewport) => {
      viewport.scrollTop = viewport.scrollHeight;
    });
    await longest.waitFor();
    assert.equal(await row("Class Main").count(), 0);
    const labelBounds = await longest.locator(".representation-tree__label").boundingBox();
    const scrolledBox = await boxes.first().boundingBox();
    closeTo(scrolledBox.x + scrolledBox.width, labelBounds.x + labelBounds.width + 3);
    closeTo(scrolledBox.width, initialBox.width);

    const scrollLeft = await page.getByRole("application").evaluate((viewport) => {
      viewport.scrollLeft = 35;
      return viewport.scrollLeft;
    });
    assert.ok(scrollLeft > 0);
    closeTo((await boxes.first().boundingBox()).x, scrolledBox.x - scrollLeft);
  });
});

function node(fragmentId, label, children = []) {
  return { fragmentId, label, children };
}

function closeTo(actual, expected) {
  assert.ok(Math.abs(actual - expected) < 1, `expected ${actual} to be within 1px of ${expected}`);
}

function treeFixture() {
  return {
    name: "tree-highlight-test-fixture",
    resolveId: (id) => (id === fixtureModule ? id : null),
    load(id) {
      if (id !== fixtureModule) {
        return null;
      }
      return `
        import { createElement, useState } from "react";
        import { createRoot } from "react-dom/client";
        import { TreeRepresentationViewer } from "/src/presentation/components/organisms/TreeRepresentationViewer.tsx";
        import { FragmentSelectionHarness } from "/tests/presentation/support/FragmentSelectionHarness.tsx";
        import { CompilerExplorerPage } from "/src/presentation/components/pages/CompilerExplorerPage.tsx";
        import "@fontsource/jetbrains-mono/latin-400.css";
        import "/src/index.css";

        function treeTrace(root) {
          const fragments = [];
          const relations = [];
          const pending = [root];
          while (pending.length > 0) {
            const node = pending.pop();
            fragments.push({ id: node.fragmentId, type: "CLASS_NODE" });
            if (node.children.length > 0) {
              relations.push({
                id: "contains-" + node.fragmentId, type: "CONTAINS",
                sources: new Set([node.fragmentId]),
                targets: new Set(node.children.map(child => child.fragmentId)),
              });
              pending.push(...node.children);
            }
          }
          return {
            representations: [{ id: "tree", sources: ["Main.jack"], displayName: "AST", content: { root }, fragments }],
            relations, optimizationSteps: [],
          };
        }

        export async function mountKeyboard(root, contextParentId) {
          await document.fonts.load('13px "JetBrains Mono"');
          const trace = treeTrace(root);
          if (contextParentId) {
            trace.representations.push({
              id: "mapped", sources: [], displayName: "Mapped",
              content: { text: "@0", fragmentTextMappings: [{ fragmentId: "mapped-text", ranges: [{ startOffset: 0, endOffset: 1 }] }], lineNumberMappings: [] },
              fragments: [{ id: "mapped-text", type: "A_INSTRUCTION" }],
            });
            trace.relations.push({ id: "mapping", type: "MAPS_TO", sources: new Set([contextParentId]), targets: new Set(["mapped-text"]) });
          }
          createRoot(document.querySelector("#fixture")).render(createElement(FragmentSelectionHarness, { trace }));
          await document.fonts.ready;
        }

        export async function mountWorkbench(root) {
          await document.fonts.load('13px "JetBrains Mono"');
          const trace = treeTrace(root);
          const after = { fragmentId: "after", label: "Optimized Main", children: [] };
          trace.representations.push({ id: "optimized", sources: ["Main.jack"], displayName: "Optimized AST", content: { root: after }, fragments: [{ id: "after", type: "CLASS_NODE" }] });
          trace.relations.push({ id: "optimization", type: "OPTIMIZED_TO", sources: new Set([root.fragmentId]), targets: new Set(["after"]) });
          trace.optimizationSteps.push({ rule: "CONSTANT_FOLDING", explanation: "Fold expression", sourceFile: "Main.jack", beforeRepresentationIds: ["tree"], afterRepresentationIds: ["optimized"], changeRelationId: "optimization" });
          const parent = document.querySelector("#fixture");
          parent.style.cssText = "display:flex;width:900px;height:600px";
          createRoot(parent).render(createElement(CompilerExplorerPage, { trace }));
          await document.fonts.ready;
        }

        export async function mount(root, kind, ids) {
          await document.fonts.load('13px "JetBrains Mono"');
          const parentByFragmentId = new Map();
          const pendingNodes = [root];
          while (pendingNodes.length > 0) {
            const parent = pendingNodes.pop();
            for (const child of parent.children) {
              parentByFragmentId.set(child.fragmentId, parent.fragmentId);
              pendingNodes.push(child);
            }
          }
          function Tree() {
            const [target, setTarget] = useState(null);
            return createElement(TreeRepresentationViewer, {
              parentByFragmentId,
              title: "AST",
              content: { root: root },
              selectedRelatedFragments: {
                directFragmentIds: new Set(kind === "direct" ? ids : []),
                contextualFragmentIds: new Set(kind === "contextual" ? ids : []),
              },
              previewDirectFragmentIds: new Set(),
              previewContextualFragmentIds: new Set(),
              keyboardPreviewFragmentId: target,
              isSelectionOrigin: true,
              onFragmentKeyboardPreview: setTarget,
            });
          }
          createRoot(document.querySelector("#fixture")).render(createElement(Tree));
        }
      `;
    },
  };
}
