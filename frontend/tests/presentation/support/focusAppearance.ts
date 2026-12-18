import assert from "node:assert/strict";
import type { Locator } from "playwright-core";
import { PNG } from "pngjs";
import { contrast, type Color } from "./colorContrast";

function colorAt(image: PNG, offset: number): Color {
  const { data } = image;
  return [data[offset] / 255, data[offset + 1] / 255, data[offset + 2] / 255];
}

/** Count changes along the perimeter, excluding text, carets and selection changes inside. */
function contrastingArea(focused: PNG, unfocused: PNG, round: boolean): number {
  let area = 0;
  for (let y = 0; y < focused.height; y++) {
    for (let x = 0; x < focused.width; x++) {
      // Include four pixels on each side of the edge, including the panel's one-pixel border.
      if (!round && x >= 8 && x < focused.width - 8 && y >= 8 && y < focused.height - 8) {
        continue;
      }
      const offset = (y * focused.width + x) * 4;
      if (contrast(colorAt(focused, offset), colorAt(unfocused, offset)) >= 3) {
        area++;
      }
    }
  }
  return area;
}

/** Check the visible component, which can be a row or editor around the focus owner. */
export async function expectFocusAppearance(owner: Locator, component = owner) {
  const name = component.toString();
  assert.ok(await owner.evaluate((node) => node.matches(":focus-visible")), name + " lacks focus");
  const bounds = await component.evaluate((node) => {
    const rect = node.getBoundingClientRect();
    // Sample the edges and center for overlapping content, staying inside rounded corners.
    const round = getComputedStyle(node).borderRadius === "50%";
    const inset = round ? rect.width * 0.2 : 2;
    const xs = [rect.left + inset, rect.left + rect.width / 2, rect.right - inset];
    const ys = [rect.top + inset, rect.top + rect.height / 2, rect.bottom - inset];
    const visible = xs.every((x) =>
      ys.every((y) => node.contains(document.elementFromPoint(x, y))),
    );
    return { x: rect.x, y: rect.y, width: rect.width, height: rect.height, visible, round };
  });
  assert.ok(bounds.visible, name + " is obscured");

  // Capture the same screen coordinates after blur so no neighboring control gains focus.
  const clip = {
    x: Math.round(bounds.x) - 4,
    y: Math.round(bounds.y) - 4,
    width: Math.round(bounds.width) + 8,
    height: Math.round(bounds.height) + 8,
  };
  const capture = async () =>
    PNG.sync.read(await owner.page().screenshot({ clip, scale: "css", animations: "disabled" }));
  const focused = await capture();
  await owner.blur();
  const unfocused = await capture();
  await owner.focus();

  // WCAG 2.4.13 uses a two CSS pixel perimeter and a 3:1 change at the same pixels.
  const minimum = bounds.round ? 2 * Math.PI * bounds.width : 4 * (bounds.width + bounds.height);
  const area = contrastingArea(focused, unfocused, bounds.round);
  assert.ok(
    area >= minimum,
    name + ": " + area + " contrasting pixels, expected at least " + minimum,
  );
}
