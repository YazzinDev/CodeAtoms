import assert from "node:assert/strict";
import { after, before, describe, it } from "node:test";
import { chromium } from "playwright-core";
import { createServer } from "vite";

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
    return page.getByRole("option", { name: new RegExp(`^${label}, depth`) });
  }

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

    await page.getByRole("listbox").evaluate((viewport) => {
      viewport.scrollTop = viewport.scrollHeight;
    });
    await longest.waitFor();
    assert.equal(await row("Class Main").count(), 0);
    const labelBounds = await longest.locator(".representation-tree__label").boundingBox();
    const scrolledBox = await boxes.first().boundingBox();
    closeTo(scrolledBox.x + scrolledBox.width, labelBounds.x + labelBounds.width + 3);
    closeTo(scrolledBox.width, initialBox.width);

    const scrollLeft = await page.getByRole("listbox").evaluate((viewport) => {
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
        import { createElement } from "react";
        import { createRoot } from "react-dom/client";
        import { TreeRepresentationViewer } from "/src/presentation/components/organisms/TreeRepresentationViewer.tsx";
        import "@fontsource/jetbrains-mono/latin-400.css";
        import "/src/index.css";

        export async function mount(root, kind, ids) {
          await document.fonts.load('13px "JetBrains Mono"');
          createRoot(document.querySelector("#fixture")).render(createElement(TreeRepresentationViewer, {
            content: { roots: [root] },
            selectedDirectFragmentIds: new Set(kind === "direct" ? ids : []),
            selectedContextualFragmentIds: new Set(kind === "contextual" ? ids : []),
            previewDirectFragmentIds: new Set(),
            previewContextualFragmentIds: new Set(),
            isSelectionOrigin: true,
            onFragmentKeyboardPreview: () => {},
          }));
        }
      `;
    },
  };
}
