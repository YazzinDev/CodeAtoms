import assert from "node:assert/strict";
import { after, before, describe, it } from "node:test";
import { chromium } from "playwright-core";
import { createServer } from "vite";

const fixturePath = "/fragment-highlight-fixture.mjs";
const fixturePage = "/fragment-highlight-test";
const markerSelector = ".fragment-highlight-layer > .fragment-highlight";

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
    await page.route(`**${fixturePage}`, (route) =>
      route.fulfill({ contentType: "text/html", body: "<!doctype html><div id='fixture'></div>" }),
    );
  });

  after(async () => {
    try {
      await browser?.close();
    } finally {
      await server?.close();
    }
  });

  async function mount(text, selectedText, syntax, { hoveredFragmentId } = {}) {
    await page.goto(`http://127.0.0.1:${server.httpServer.address().port}${fixturePage}`);
    const fragmentTextMappings = selectedText.map((fragment, index) => {
      const startOffset = text.indexOf(fragment);
      assert.notEqual(startOffset, -1);
      return {
        fragmentId: `fragment-${index}`,
        ranges: [{ startOffset, endOffset: startOffset + fragment.length - 1 }],
      };
    });
    await page.evaluate(
      async ({ modulePath, content, hoveredId }) =>
        (await import(modulePath)).mount(content, hoveredId),
      {
        modulePath: fixturePath,
        content: { text, syntax, lineNumberMappings: [], fragmentTextMappings },
        hoveredId: hoveredFragmentId,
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
    closeTo(boxes[0].left, textBounds[0].left - 3);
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
    await mount(text, [text], "hack");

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
        import { EditorState } from "@codemirror/state";
        import { EditorView, lineNumbers } from "@codemirror/view";
        import { fragmentHighlightExtension, setFragmentHighlights }
          from "/src/presentation/codemirror/highlighting/fragmentHighlightExtension.ts";
        import { representationSyntaxExtension }
          from "/src/presentation/codemirror/syntax/representationSyntaxExtension.ts";
        import "@fontsource/jetbrains-mono/latin-400.css";
        import "@fontsource/jetbrains-mono/latin-600.css";
        import "/src/index.css";
        import "/src/presentation/components/organisms/TextRepresentationViewer.css";

        export async function mount(content, hoveredFragmentId) {
          const parent = document.querySelector("#fixture");
          parent.className = "representation-editor";
          parent.style.cssText = "width: 320px; height: 180px";
          await document.fonts.load('13px "JetBrains Mono"');
          const view = new EditorView({
            parent,
            state: EditorState.create({
              doc: content.text,
              extensions: [
                EditorView.editable.of(false),
                lineNumbers(),
                representationSyntaxExtension(content.syntax, content.text),
                fragmentHighlightExtension(content),
              ],
            }),
          });
          window.highlightEditor = view;
          view.dispatch({ effects: setFragmentHighlights.of({
            selectedDirectFragmentIds: new Set(content.fragmentTextMappings.map(({ fragmentId }) => fragmentId)),
            selectedContextualFragmentIds: new Set(),
            previewDirectFragmentIds: new Set(),
            previewContextualFragmentIds: new Set(),
            hoveredFragmentId,
          }) });
          await document.fonts.ready;
        }
      `;
    },
  };
}
