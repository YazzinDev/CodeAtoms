import type { Locator, Page } from "playwright-core";
import { expect } from "vitest";

const markerSelectors = {
  direct: ".cm-layer .fragment-highlight, .tree-highlight-layer--direct > div",
  context: ".cm-layer .fragment-contextual, .tree-highlight-layer--contextual > div",
  before:
    ".cm-layer .optimization-change--before, .tree-highlight-layer__region.optimization-change--before",
  after:
    ".cm-layer .optimization-change--after, .tree-highlight-layer__region.optimization-change--after",
};

export function viewer(page: Page, name: string) {
  return page.getByRole("application", { name, exact: true });
}

export function markers(view: Locator, kind: keyof typeof markerSelectors) {
  return view.locator(markerSelectors[kind]);
}

/** Read the characters under the visible boxes, including context that has no text decoration. */
async function highlightedText(view: Locator, markerSelector: string) {
  return view.evaluate((panel, selector) => {
    const viewport = panel.getBoundingClientRect();
    const boxes = Array.from(panel.querySelectorAll(selector))
      .filter((marker) =>
        marker.checkVisibility({ opacityProperty: true, visibilityProperty: true }),
      )
      .map((marker) => marker.getBoundingClientRect());
    const inside = boxes.every(
      (box) =>
        box.left >= Math.max(0, viewport.left) &&
        box.right <= Math.min(innerWidth, viewport.left + panel.clientWidth) &&
        box.top >= Math.max(0, viewport.top) &&
        box.bottom <= Math.min(innerHeight, viewport.top + panel.clientHeight),
    );

    // A glyph belongs to a box when its center is inside the box, regardless of edge padding.
    const range = document.createRange();
    const lines = panel.querySelectorAll(".cm-line, .representation-tree__label");
    const text = Array.from(lines, (line) => {
      const walker = document.createTreeWalker(line, NodeFilter.SHOW_TEXT);
      let selected = "";
      while (walker.nextNode()) {
        const node = walker.currentNode as Text;
        for (let offset = 0; offset < node.length; offset++) {
          range.setStart(node, offset);
          range.setEnd(node, offset + 1);
          const glyph = range.getBoundingClientRect();
          const x = glyph.left + glyph.width / 2;
          const y = glyph.top + glyph.height / 2;
          const covered = boxes.some(
            (box) => box.left <= x && x < box.right && box.top <= y && y < box.bottom,
          );
          selected += covered ? node.data[offset] : "";
        }
      }
      return selected.trim();
    });
    return { inside, text: text.filter(Boolean) };
  }, markerSelector);
}

export async function expectHighlight(
  view: Locator,
  kind: keyof typeof markerSelectors,
  ...lines: string[]
) {
  await expect
    .poll(() => highlightedText(view, markerSelectors[kind]), {
      message: view.toString() + " " + kind,
      timeout: 5000,
    })
    .toEqual({ inside: true, text: lines });
}
