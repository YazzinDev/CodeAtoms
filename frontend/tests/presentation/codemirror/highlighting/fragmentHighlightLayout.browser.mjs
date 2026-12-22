import assert from "node:assert/strict";
import { after, before, describe, it } from "node:test";
import { chromium } from "playwright-core";
import { createServer } from "vite";
import { assertSameBoxes, measureBoxes } from "../../support/selectionGeometry.mjs";

const fixturePath = "/fragment-highlight-fixture.mjs";
const fixturePage = "/fragment-highlight-test";
const markerSelector = ".fragment-highlight-layer > .fragment-highlight";
const navigationSelector = ".fragment-navigation-layer > .fragment-navigation-target";

describe("fragment highlight layout in Chromium", { timeout: 30_000 }, () => {
  let server;
  let browser;
  let page;

  before(async () => {
    server = await createServer({
      server: { host: "127.0.0.1", port: 0 },
      logLevel: "silent",
      plugins: [highlightFixture()],
    });
    await server.listen();
    browser = await chromium.launch({
      channel: process.platform === "win32" ? "msedge" : undefined,
    });
    page = await browser.newPage();
    const body = await server.transformIndexHtml(
      fixturePage,
      "<!doctype html><html><head></head><body><div id='fixture'></div></body></html>",
    );
    await page.route(`**${fixturePage}`, (route) =>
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

  async function mount(
    text,
    selectedText,
    syntax,
    { hoveredFragmentId, changeSide, fontSize } = {},
  ) {
    await page.goto(`http://127.0.0.1:${server.httpServer.address().port}${fixturePage}`);
    if (fontSize) {
      await page.addStyleTag({ content: `#fixture { --code-font-size: ${fontSize}; }` });
    }
    const fragmentTextMappings = selectedText.map((fragment, index) => {
      const startOffset = text.indexOf(fragment);
      assert.notEqual(startOffset, -1);
      return {
        fragmentId: `fragment-${index}`,
        ranges: [{ startOffset, endOffset: startOffset + fragment.length - 1 }],
      };
    });
    await page.evaluate(
      async ({ modulePath, content, hoveredId, side }) =>
        (await import(modulePath)).mount(content, hoveredId, side),
      {
        modulePath: fixturePath,
        content: { text, syntax, lineNumberMappings: [], fragmentTextMappings },
        hoveredId: hoveredFragmentId,
        side: changeSide,
      },
    );
    await page.locator(markerSelector).first().waitFor();
  }

  async function measure(text, spans) {
    return page.evaluate(
      ({ selector, offsets }) => {
        const view = window.highlightEditor;
        const boxes = Array.from(document.querySelectorAll(selector), (element) => {
          const { left, right, top, bottom, width } = element.getBoundingClientRect();
          return { left, right, top, bottom, width };
        });
        const textBounds = offsets.map(([from, to]) => ({
          left: view.coordsAtPos(from, 1).left,
          right: view.coordsAtPos(to, -1).right,
          top: view.documentTop + view.lineBlockAt(from).top,
          bottom: view.documentTop + view.lineBlockAt(to - 1).bottom,
        }));
        return { boxes, textBounds };
      },
      {
        selector: markerSelector,
        offsets: spans.map((span) => [text.indexOf(span), text.indexOf(span) + span.length]),
      },
    );
  }

  async function mountKeyboard(text, fragments, syntax, parents = [], contextParentId = null) {
    await page.goto(`http://127.0.0.1:${server.httpServer.address().port}${fixturePage}`);
    const fragmentTextMappings = fragments.map(([fragmentId, spans]) => ({
      fragmentId,
      ranges: spans.map((span) => {
        const startOffset = text.indexOf(span);
        assert.notEqual(startOffset, -1);
        return { startOffset, endOffset: startOffset + span.length - 1 };
      }),
    }));
    await page.evaluate(
      async ({ modulePath, content, parents: parentPairs, contextParentId: mappedParentId }) =>
        (await import(modulePath)).mountKeyboard(content, parentPairs, mappedParentId),
      {
        modulePath: fixturePath,
        content: { text, syntax, fragmentTextMappings, lineNumberMappings: [] },
        parents,
        contextParentId,
      },
    );
    await page.getByRole("application", { name: "Code" }).waitFor();
    await page.evaluate(async (modulePath) => {
      window.highlightEditor = (await import(modulePath)).getEditor();
    }, fixturePath);
    await page.keyboard.press("Tab");
    await page.keyboard.press("ArrowRight");
    await page.locator(navigationSelector).first().waitFor();
  }

  async function confirmKeyboardSelection(fragmentId) {
    assert.equal(
      await page
        .locator(navigationSelector)
        .first()
        .evaluate((element) => getComputedStyle(element).outlineStyle),
      "solid",
    );
    const navigationBoxes = await measureBoxes(page.locator(navigationSelector));
    const previewBoxes = await measureBoxes(
      page.locator(".fragment-preview-layer > .fragment-preview"),
    );
    const contextual = await measureBoxes(
      page.locator(".fragment-preview-contextual-layer > .fragment-preview-contextual"),
    );
    await page.keyboard.press("Space");
    await page.waitForFunction(
      (id) => document.querySelector("[data-selected-fragment]").dataset.selectedFragment === id,
      fragmentId,
    );
    await page.locator(markerSelector).first().waitFor();
    assertSameBoxes(previewBoxes, await measureBoxes(page.locator(markerSelector)));
    assertSameBoxes(navigationBoxes, await measureBoxes(page.locator(navigationSelector)));
    assertSameBoxes(
      contextual,
      await measureBoxes(page.locator(".fragment-contextual-layer > .fragment-contextual")),
    );
    return navigationBoxes;
  }

  it("outlines all split mappings exactly as Space selects them", async () => {
    const text = "    let x = foo;\n    return y;\n\n    let z = foo;";
    await mountKeyboard(text, [["split", ["foo", "return y;"]]], "jack");
    const boxes = await confirmKeyboardSelection("split");
    assert.equal(boxes.length, 2);
    const { textBounds } = await measure(text, ["foo", "return y;"]);
    closeTo(boxes[0].x, textBounds[0].left);
    closeTo(boxes[0].x + boxes[0].width, textBounds[0].right);
    closeTo(boxes[1].x, textBounds[1].left - 3);
  });

  it("keeps the selection while Escape closes a dialog and clears it on the next press", async () => {
    await mountKeyboard("return;", [["return", ["return;"]]], "jack");
    await confirmKeyboardSelection("return");
    const viewer = page.getByRole("application", { name: "Code" });
    await page.evaluate(() => {
      const dialog = document.createElement("dialog");
      dialog.textContent = "Compilation warning";
      document.body.append(dialog);
      dialog.showModal();
    });

    await page.keyboard.press("Escape");
    await page.locator("dialog[open]").waitFor({ state: "detached" });
    assert.equal(await page.locator(markerSelector).count(), 1);

    await page.keyboard.press("Escape");
    await page.locator(markerSelector).waitFor({ state: "detached" });
    await page.locator(navigationSelector).waitFor({ state: "detached" });
    assert.equal(await viewer.evaluate((element) => element === document.activeElement), true);
  });

  it("outlines only the previewed VM return while its enclosing instructions are context", async () => {
    const instructions = "push constant 15\nreturn";
    const text = `function OptimizationDemo.value 0\n${instructions}`;
    await mountKeyboard(
      text,
      [
        ["return-block", [instructions]],
        ["return", ["return"]],
      ],
      "vm",
      [["return-block", "return"]],
      "return-block",
    );
    await page.keyboard.press("ArrowDown");
    await page.waitForFunction(
      () => document.querySelector("[data-preview-fragment]").dataset.previewFragment === "return",
    );

    assert.equal(
      await page.locator("[data-selected-fragment]").getAttribute("data-selected-fragment"),
      "",
    );
    assert.deepEqual(await page.locator(".cm-fragment-hover-underline").allTextContents(), [
      "return",
    ]);
    assert.equal(await page.locator(markerSelector).count(), 0);
    const boxes = await measureBoxes(page.locator(navigationSelector));
    assert.equal(boxes.length, 1, "context must not receive the keyboard target outline");
    const { textBounds } = await measure(text, ["return"]);
    closeTo(boxes[0].y, textBounds[0].top);
    closeTo(boxes[0].y + boxes[0].height, textBounds[0].bottom);
    await confirmKeyboardSelection("return");
  });

  it("keeps return outlined when selection and expansion preview cover its block", async () => {
    const text = "push constant 15\nreturn";
    await mountKeyboard(
      text,
      [
        ["block", [text]],
        ["return", ["return"]],
      ],
      "vm",
      [["block", "return"]],
    );
    await page.keyboard.press("ArrowDown");
    await page.keyboard.press("Space");
    await page.waitForFunction(
      () =>
        document.querySelector("[data-selected-fragment]").dataset.selectedFragment === "return",
    );
    await page.keyboard.press("Space");
    await page.waitForFunction(
      () => document.querySelector("[data-selected-fragment]").dataset.selectedFragment === "block",
    );

    assert.deepEqual(await page.locator(".cm-fragment-hover-underline").allTextContents(), [
      "return",
    ]);
    const boxes = await measureBoxes(page.locator(navigationSelector));
    const { textBounds } = await measure(text, ["return"]);
    assert.equal(boxes.length, 1);
    closeTo(boxes[0].y, textBounds[0].top);
    closeTo(boxes[0].y + boxes[0].height, textBounds[0].bottom);
    assert.ok((await measureBoxes(page.locator(markerSelector)))[0].height > boxes[0].height);
  });

  it("outlines an indented Jack block without sizing it to comments", async () => {
    const text =
      "    if (true) {\n\tlet result = result + 1; // a very long trailing comment\n      // another comment\n    }";
    await mountKeyboard(text, [["block", [text]]], "jack");
    const boxes = await confirmKeyboardSelection("block");
    const { textBounds } = await measure(text, ["if (true) {", "let result = result + 1;", "}"]);
    assert.equal(boxes.length, 1);
    closeTo(boxes[0].x, textBounds[0].left - 3);
    closeTo(boxes[0].x + boxes[0].width, textBounds[1].right + 3);
    closeTo(boxes[0].y + boxes[0].height, textBounds[2].bottom - 0.5);
  });

  it("realigns selections and changes when the keyword font loads after the first draw", async () => {
    const text = "    let x = 2+3;\n\n    return 5;";
    const spans = ["2+3", "5"];
    let delayedKeywordFont = false;
    await page.route(
      "**/jetbrains-mono-latin-600-normal.woff2*",
      async (route) => {
        await page.locator(markerSelector).first().waitFor();
        delayedKeywordFont = true;
        await route.continue();
      },
      { times: 1 },
    );
    await mount(text, spans, "jack", { changeSide: "before", fontSize: "15px" });
    await page.evaluate(
      () => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))),
    );

    const { boxes, textBounds } = await measure(text, spans);
    const changes = await measureBoxes(page.locator(".optimization-change--before"));
    assert.ok(delayedKeywordFont, "the first draw used the fallback font");
    for (const [index, bounds] of textBounds.entries()) {
      closeTo(boxes[index].left, bounds.left);
      closeTo(changes[index].x, bounds.left);
    }
  });

  for (const changeSide of ["before", "after"]) {
    it(`centers ${changeSide} changes and selections next to punctuation`, async () => {
      const text = "    let x = 2+3;\n\n    let y = 4+5 + x;\n\n    return 6;";
      const spans = ["2+3", "4", "5", "6"];
      await mount(text, spans, "jack", { changeSide });

      const { boxes, textBounds } = await measure(text, spans);
      const changes = page.locator(
        `.optimization-change-layer > .optimization-change--${changeSide}`,
      );
      const selection = await measureBoxes(page.locator(markerSelector));
      assert.deepEqual(await measureBoxes(changes), selection);
      assert.equal(boxes.length, spans.length);
      for (const [index, box] of boxes.entries()) {
        closeTo(box.left, textBounds[index].left);
        closeTo(box.right, textBounds[index].right);
      }
    });

    it(`matches the selection for ${changeSide} changes across comments and partial lines`, async () => {
      const block = [
        "    if (true) {",
        "      // a long comment between statements",
        "\tlet x = 1;    // a trailing comment",
        "    }   ",
      ].join("\n");
      const text = `${block}\n    return   x + 1;`;
      await mount(text, [block, "let x = 1;", "   x "], "jack", { changeSide });

      const changes = page.locator(
        `.optimization-change-layer > .optimization-change--${changeSide}`,
      );
      const selection = await measureBoxes(page.locator(markerSelector));
      assert.equal(selection.length, 2);
      assert.deepEqual(await measureBoxes(changes), selection);
      const changedText = page.locator(`.optimization-change--${changeSide}-text`);
      assert.equal((await changedText.allTextContents()).join(""), "if (true) {let x = 1;}x");
    });
  }

  it("keeps enclosing context out of the keyboard target around a mapped block", async () => {
    const statement = "    let x = 1;";
    const text = `  if (true) {\n${statement}\n  }`;
    await mountKeyboard(
      text,
      [
        ["block", [text]],
        ["statement", [statement]],
      ],
      "jack",
      [["block", "statement"]],
      "block",
    );
    await page.keyboard.press("ArrowRight");
    const contextual = page.locator(
      ".fragment-preview-contextual-layer > .fragment-preview-contextual",
    );
    await contextual.waitFor();
    const contextBoxes = await measureBoxes(contextual);
    const mapped = page.getByRole("application", { name: "Mapped" });
    assert.equal(await mapped.locator(".fragment-navigation-target").count(), 0);
    const boxes = await confirmKeyboardSelection("statement");
    assert.equal(boxes.length, 1);
    assert.equal(contextBoxes.length, 1);
    const { textBounds } = await measure(text, ["let x = 1;", "if (true) {", "}"]);
    closeTo(boxes[0].x, textBounds[0].left - 3);
    closeTo(contextBoxes[0].y, textBounds[1].top + 0.5);
    closeTo(contextBoxes[0].y + contextBoxes[0].height, textBounds[2].bottom - 0.5);
    assert.equal(await mapped.locator(".fragment-navigation-target").count(), 0);
  });

  it("shares joined Hack boxes and narrow Binary fields with selection", async () => {
    const text = "@15\nD=A\n@SP\nA=M\nM=M+1\n@LCL\nD=M\n@R13";
    await mountKeyboard(
      text,
      [["instructions", ["@15\nD=A\n@SP\nA=M\nM=M+1", "@LCL\nD=M\n@R13"]]],
      "hack",
    );
    const boxes = await confirmKeyboardSelection("instructions");
    assert.equal(boxes.length, 1);
    const { textBounds } = await measure(text, ["M=M+1"]);
    closeTo(boxes[0].x + boxes[0].width, textBounds[0].right + 3);

    await mountKeyboard("1110001100000000", [["field", ["1100"]]], "binary");
    const fieldBoxes = await confirmKeyboardSelection("field");
    const fieldBounds = (await measure("1110001100000000", ["1100"])).textBounds[0];
    assert.equal(fieldBoxes.length, 1);
    closeTo(fieldBoxes[0].x, fieldBounds.left);
    closeTo(fieldBoxes[0].x + fieldBoxes[0].width, fieldBounds.right);
  });

  it("keeps the navigated fragment outlined through parent selections and clears on mouse takeover", async () => {
    const statement = "    let x = 1;";
    const block = `  if (true) {\n${statement}\n  }`;
    const text = `function void run() {\n${block}\n  return;\n}`;
    await mountKeyboard(
      text,
      [
        ["root", [text]],
        ["block", [block]],
        ["statement", [statement]],
      ],
      "jack",
      [
        ["root", "block"],
        ["block", "statement"],
      ],
    );
    await page.keyboard.press("ArrowRight");
    await page.keyboard.press("ArrowRight");
    await confirmKeyboardSelection("statement");
    await page.waitForFunction(
      () => document.querySelector("[data-preview-fragment]").dataset.previewFragment === "block",
    );
    await confirmKeyboardSelection("block");
    await page.waitForFunction(
      () => document.querySelector("[data-preview-fragment]").dataset.previewFragment === "root",
    );
    await confirmKeyboardSelection("root");

    await page.locator(".cm-line").filter({ hasText: "return;" }).hover();
    await page.waitForFunction(() => !document.querySelector(".fragment-navigation-target"));
    await page.keyboard.press("ArrowRight");
    await page.locator(navigationSelector).first().waitFor();
    await page.keyboard.press("Tab");
    await page.waitForFunction(() => !document.querySelector(".fragment-navigation-target"));
  });

  it("keeps keyboard and selection geometry equal while scrolling a long block", async () => {
    const text = `@${"longSymbol".repeat(15)}\n${"D=M\n".repeat(300)}@LCL`;
    await mountKeyboard(text, [["block", [text]]], "hack");
    const initial = await measureBoxes(page.locator(navigationSelector));
    await page.getByRole("application").evaluate((scroller) => {
      scroller.scrollTo({ top: scroller.scrollHeight, left: 35 });
    });
    await page.waitForFunction(() => window.highlightEditor.viewport.from > 0);
    const boxes = await confirmKeyboardSelection("block");
    closeTo(boxes[0].width, initial[0].width);
    assert.ok(await page.evaluate(() => window.highlightEditor.scrollDOM.scrollLeft > 0));
  });

  it("keeps the panel focus outline when the selected range has no code box", async () => {
    await page.goto(`http://127.0.0.1:${server.httpServer.address().port}${fixturePage}`);
    await page.evaluate(async (modulePath) => {
      await (
        await import(modulePath)
      ).mountKeyboard(
        {
          text: "// a comment",
          syntax: "jack",
          lineNumberMappings: [],
          fragmentTextMappings: [
            { fragmentId: "comment", ranges: [{ startOffset: 0, endOffset: 11 }] },
          ],
        },
        [],
      );
    }, fixturePath);
    await page.getByRole("application", { name: "Code" }).waitFor();
    await page.keyboard.press("Tab");
    await page.keyboard.press("ArrowRight");
    await page.waitForFunction(
      () => document.querySelector("[data-preview-fragment]").dataset.previewFragment === "comment",
    );
    assert.equal(await page.locator(navigationSelector).count(), 0);
    const panelOutline = await page
      .locator(".representation-panel")
      .evaluate((content) => getComputedStyle(content, "::after").borderTopStyle);
    assert.equal(panelOutline, "solid");
    await page.keyboard.press("Space");
    assert.equal(await page.locator(markerSelector).count(), 0);
  });

  it("fits an indented Jack block to its text and leaves a gap before a separate block", async () => {
    const conditional =
      "    if (true) {\n\tlet result = result + 5;\n    } else {\n\tlet result = 0;\n    }";
    const secondBlock = "    while (false) {\n    }";
    const text = `${conditional}\n\n${secondBlock}`;
    await mount(text, [conditional, secondBlock], "jack");

    const { boxes, textBounds } = await measure(text, ["if (true) {", "let result = result + 5;"]);
    assert.equal(boxes.length, 2);
    closeTo(boxes[0].left, textBounds[0].left - 3);
    closeTo(boxes[0].right, textBounds[1].right + 3);
    assert.ok(boxes[1].top - boxes[0].bottom > 15);
    assert.ok(boxes[1].width < boxes[0].width);
  });

  it("joins selected Jack code around comments without sizing the box to them", async () => {
    const firstBranch = "    if (true) {\n      let factor = factor + 20;";
    const secondBranch = "    } else { let factor = 5; }";
    const comment = "a long explanation ".repeat(12);
    const text = [
      "class Ball {",
      "  method void bounce() {",
      "    var int factor;",
      `${firstBranch} // ${comment}`,
      `      /* ${comment}`,
      "",
      "      */",
      `${secondBranch} // ${comment}`,
      "    return;",
      "  }",
      "}",
    ].join("\n");
    await mount(text, [firstBranch, secondBranch], "jack");

    const { boxes, textBounds } = await measure(text, [
      "if (true) {",
      "let factor = factor + 20;",
      secondBranch.trim(),
    ]);
    assert.equal(boxes.length, 1);
    closeTo(boxes[0].left, textBounds[0].left - 3);
    closeTo(boxes[0].right, textBounds[1].right + 3);
    closeTo(boxes[0].bottom, textBounds[2].bottom - 0.5);
  });

  it("leaves inline and trailing comments out of the rendered hover underline", async () => {
    const statement = "    let x = 1 /* inline */ + 2; // at the end";
    const text = `class Example {\n  function void run() {\n    var int x;\n${statement}\n    return;\n  }\n}`;
    await mount(text, [statement], "jack", { hoveredFragmentId: "fragment-0" });

    const underlinedText = await page.locator(".cm-fragment-hover-underline").allTextContents();
    assert.equal(underlinedText.join(""), "let x = 1+ 2;");
    for (const comment of ["/* inline */", "// at the end"]) {
      const commentElement = page.getByText(comment, { exact: true });
      assert.equal(
        await commentElement.evaluate((element) =>
          Boolean(element.closest(".cm-fragment-hover-underline")),
        ),
        false,
      );
    }
  });

  it("draws one narrow box across consecutive Hack instruction mappings", async () => {
    const text = "(DONE_0)\n@15\nD=A\n@SP\nA=M\nM=M+1\n@LCL\nD=M\n@R13\n@unselectedLongSymbol";
    await mount(text, ["@15\nD=A\n@SP\nA=M\nM=M+1", "@LCL\nD=M\n@R13"], "hack");

    const { boxes, textBounds } = await measure(text, ["@15", "M=M+1", "@R13"]);
    assert.equal(boxes.length, 1);
    closeTo(boxes[0].left, textBounds[0].left - 3);
    closeTo(boxes[0].right, textBounds[1].right + 3);
    closeTo(boxes[0].top, textBounds[0].top + 0.5);
    closeTo(boxes[0].bottom, textBounds[2].bottom - 0.5);
  });

  it("keeps partially selected lines out of neighboring boxes", async () => {
    const text = "    let x = foo;\n    return y;";
    await mount(text, ["foo", "return y;"], "jack");

    const { boxes, textBounds } = await measure(text, ["foo", "return y;"]);
    assert.equal(boxes.length, 2);
    closeTo(boxes[0].left, textBounds[0].left);
    closeTo(boxes[0].right, textBounds[0].right);
    closeTo(boxes[1].left, textBounds[1].left - 3);
  });

  it("includes the width of fallback glyphs in a fully selected block", async () => {
    const text = 'if (true) {\n    return "語🙂";\n}';
    await mount(text, [text], "jack");

    const { boxes, textBounds } = await measure(text, ['return "語🙂";']);
    assert.equal(boxes.length, 1);
    closeTo(boxes[0].right, textBounds[0].right + 3);
  });

  it("keeps the width of a block when its longest line leaves the viewport", async () => {
    const longestLine = `@${"longSymbol".repeat(15)}`;
    const text = `${longestLine}\n${"D=M\n".repeat(300)}@LCL`;
    await mount(text, [text], "hack", { changeSide: "before" });

    const {
      boxes: [initialBox],
    } = await measure(text, []);
    await page.evaluate(() => {
      const scroller = window.highlightEditor.scrollDOM;
      scroller.scrollTo({ top: scroller.scrollHeight, left: 12 });
    });
    await page.waitForFunction(() => window.highlightEditor.viewport.from > 0);
    assert.ok(await page.evaluate(() => window.highlightEditor.scrollDOM.scrollLeft > 0));
    const {
      boxes: [scrolledBox],
      textBounds,
    } = await measure(text, ["@LCL"]);
    closeTo(scrolledBox.width, initialBox.width);
    closeTo(scrolledBox.left, textBounds[0].left - 3);
    assert.deepEqual(
      await measureBoxes(page.locator(".optimization-change-layer > .optimization-change--before")),
      await measureBoxes(page.locator(markerSelector)),
    );
  });
});

function closeTo(actual, expected) {
  assert.ok(Math.abs(actual - expected) < 1, `expected ${actual} to be within 1px of ${expected}`);
}

function highlightFixture() {
  return {
    name: "fragment-highlight-test-fixture",
    resolveId: (id) => (id === fixturePath ? id : null),
    load(id) {
      if (id !== fixturePath) {
        return null;
      }
      return `
        import { createElement } from "react";
        import { createRoot } from "react-dom/client";
        import { EditorState } from "@codemirror/state";
        import { EditorView, lineNumbers } from "@codemirror/view";
        import { fragmentHighlightExtension, setFragmentHighlights }
          from "/src/presentation/codemirror/highlighting/fragmentHighlightExtension.ts";
        import { ADDED, REMOVED } from "/src/presentation/model/OptimizationChangeHighlight.ts";
        import { optimizationChangeHighlightExtension }
          from "/src/presentation/codemirror/highlighting/optimizationChangeHighlightExtension.ts";
        import { representationSyntaxExtension }
          from "/src/presentation/codemirror/syntax/representationSyntaxExtension.ts";
        import { FragmentSelectionHarness } from "/tests/presentation/support/FragmentSelectionHarness.tsx";
        import "@fontsource/jetbrains-mono/latin-400.css";
        import "@fontsource/jetbrains-mono/latin-600.css";
        import "/src/index.css";
        import "/src/presentation/components/organisms/TextRepresentationViewer.css";

        export async function mountKeyboard(content, parents, contextParentId) {
          const parent = document.querySelector("#fixture");
          parent.style.cssText = "display:flex;width:400px;height:180px";
          await document.fonts.load('13px "JetBrains Mono"');
          const trace = {
            representations: [{
              id: "text", sources: [], displayName: "Code", content,
              fragments: content.fragmentTextMappings.map(({ fragmentId }) => ({ id: fragmentId, type: "LET_STATEMENT" })),
            }],
            relations: parents.map(([parent, child], index) => ({
              id: "contains-" + index, type: "CONTAINS", sources: new Set([parent]), targets: new Set([child]),
            })),
            optimizationSteps: [],
          };
          if (contextParentId) {
            trace.representations.push({
              id: "mapped", sources: [], displayName: "Mapped",
              content: { root: { fragmentId: "mapped-root", label: "Mapped", children: [] } },
              fragments: [{ id: "mapped-root", type: "CLASS_NODE" }],
            });
            trace.relations.push({ id: "mapping", type: "MAPS_TO", sources: new Set([contextParentId]), targets: new Set(["mapped-root"]) });
          }
          createRoot(parent).render(createElement(FragmentSelectionHarness, { trace }));
          await document.fonts.ready;
        }

        export function getEditor() {
          return EditorView.findFromDOM(document.querySelector(".cm-content"));
        }

        export async function mount(content, hoveredFragmentId, changeSide) {
          const parent = document.querySelector("#fixture");
          parent.className = "representation-editor";
          parent.style.cssText = "width: 320px; height: 180px";
          await document.fonts.load('13px "JetBrains Mono"');
          const fragmentIds = new Set(content.fragmentTextMappings.map(({ fragmentId }) => fragmentId));
          const view = new EditorView({
            parent,
            state: EditorState.create({
              doc: content.text,
              extensions: [
                EditorView.editable.of(false),
                lineNumbers(),
                representationSyntaxExtension(content.syntax, content.text),
                fragmentHighlightExtension(content),
                changeSide ? optimizationChangeHighlightExtension(content, {
                  changedFragmentIds: fragmentIds,
                  ...(changeSide === "before" ? REMOVED : ADDED),
                }) : [],
              ],
            }),
          });
          window.highlightEditor = view;
          view.dispatch({ effects: setFragmentHighlights.of({
            selectedDirectFragmentIds: fragmentIds,
            selectedContextualFragmentIds: new Set(),
            previewDirectFragmentIds: new Set(),
            previewContextualFragmentIds: new Set(),
            keyboardPreviewFragmentId: null,
            hoveredFragmentId,
          }) });
          await document.fonts.ready;
        }
      `;
    },
  };
}
