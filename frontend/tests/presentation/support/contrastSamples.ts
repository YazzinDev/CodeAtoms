import type { Locator, Page } from "playwright-core";
import { PNG } from "pngjs";
import type { TestContext } from "vitest";
import assert from "node:assert/strict";
import { taskOutput } from "../../../../scripts/reports/report.mjs";
import { contrast, type Color } from "./colorContrast";

function channels(red: number, green: number, blue: number): Color {
  return [red / 255, green / 255, blue / 255];
}

function rgb(value: string): Color {
  const match = /^rgb\((\d+), (\d+), (\d+)\)$/.exec(value);
  // A translucent foreground would need compositing before computing luminance.
  if (!match) {
    throw Error("Expected opaque text or outline color: " + value);
  }
  return channels(Number(match[1]), Number(match[2]), Number(match[3]));
}

/** Measure the outline against the first opaque surface enclosing the marker. */
async function outlineContrast(marker: Locator) {
  const colors = await marker.evaluate((element) => {
    const style = getComputedStyle(element);
    // A computed color alone does not establish a visible outline.
    if (style.outlineStyle === "none") {
      throw Error("Missing outline");
    }
    let parent = element.parentElement;
    while (parent && getComputedStyle(parent).backgroundColor === "rgba(0, 0, 0, 0)") {
      parent = parent.parentElement;
    }
    // A missing surface cannot be treated as a white background in every theme.
    if (!parent) {
      throw Error("No background surface for outline");
    }
    return {
      foreground: style.outlineColor,
      background: getComputedStyle(parent).backgroundColor,
    };
  });
  return { ...colors, ratio: contrast(rgb(colors.foreground), rgb(colors.background)) };
}

export async function recordOutline(task: TestContext["task"], name: string, marker: Locator) {
  const measurement = await outlineContrast(marker);
  const meta = task.meta as { outlines?: Outline[] };
  (meta.outlines ??= []).push({ name, ...measurement });
  assert.ok(measurement.ratio >= 3, `${name} outline: ${measurement.ratio}:1`);
}

export type Outline = { name: string } & Awaited<ReturnType<typeof outlineContrast>>;

export async function recordGrayscale(task: TestContext["task"], page: Page, name: string) {
  const image = name + ".png";
  await page.screenshot({
    path: taskOutput("accessibility/screenshots/" + image),
    style: "html {filter:grayscale(1)}",
    animations: "disabled",
  });
  Object.assign(task.meta, { image });
}

async function textBounds(page: Page, selectors: string[]) {
  return page.evaluate(
    (targetsToMeasure) =>
      targetsToMeasure.map((selector) => {
        const element = document.querySelector(selector);
        // Keep missing targets in the result as unmeasurable.
        if (!element) {
          return { selector, parts: [] };
        }
        const walker = document.createTreeWalker(element, NodeFilter.SHOW_TEXT);
        const parts = [];
        while (walker.nextNode()) {
          const node = walker.currentNode;
          // Spaces have no painted glyphs to compare.
          if (!node.textContent?.trim()) {
            continue;
          }
          const range = document.createRange();
          range.selectNodeContents(node);
          parts.push({
            text: node.textContent,
            color: getComputedStyle(node.parentElement!).color,
            rects: Array.from(range.getClientRects(), ({ left, top, right, bottom }) => ({
              left,
              top,
              right,
              bottom,
            })),
          });
        }
        return { selector, parts };
      }),
    selectors,
  );
}

export interface TextCaptures {
  visible: string;
  background: string;
}

async function captureTextLayers(page: Page, selectors: string[], captures: TextCaptures) {
  const capture = async (file: string, style?: string) =>
    PNG.sync.read(
      await page.screenshot({
        path: taskOutput("accessibility/screenshots/" + file),
        scale: "css",
        animations: "disabled",
        style,
      }),
    );
  const visible = await capture(captures.visible);
  const style =
    selectors.map((selector) => `${selector}, ${selector} *`).join(", ") +
    " { -webkit-text-fill-color: transparent !important; text-shadow: none !important; }";
  const background = await capture(captures.background, style);

  return { visible, background };
}

/** Restore every enclosing scroll position before axe scans the next contrast mode. */
async function revealText(page: Page, selector: string) {
  return page.locator(selector).evaluateHandle((target) => {
    const positions: { node: HTMLElement; top: number; left: number }[] = [];
    for (let node = target.parentElement; node; node = node.parentElement) {
      positions.push({ node, top: node.scrollTop, left: node.scrollLeft });
    }
    target.scrollIntoView({ block: "center", inline: "nearest", behavior: "instant" });
    return () => {
      for (const { node, top, left } of positions) {
        node.scrollTo({ top, left, behavior: "instant" });
      }
    };
  });
}

export async function measureText(
  page: Page,
  selectors: string[],
  captures: TextCaptures,
  clippedSelector?: string,
) {
  const restore = clippedSelector ? await revealText(page, clippedSelector) : undefined;
  try {
    return await measureVisibleText(page, selectors, captures);
  } finally {
    await restore?.evaluate((reset) => reset());
    await restore?.dispose();
  }
}

/** Compare the CSS foreground with backgrounds at pixels occupied by the glyphs. */
async function measureVisibleText(page: Page, selectors: string[], captures: TextCaptures) {
  const targets = await textBounds(page, selectors);
  const { visible, background } = await captureTextLayers(page, selectors, captures);
  return targets.map(({ selector, parts }) => {
    const samples = parts.map(({ text, color, rects }) => {
      const foreground = rgb(color);
      const backgrounds = new Set<number>();
      for (const rect of rects) {
        collectBackgrounds(visible, background, rect, backgrounds);
      }
      const ratios = Array.from(backgrounds, (pixel) =>
        contrast(foreground, channels(pixel >> 16, (pixel >> 8) & 255, pixel & 255)),
      );
      return {
        text,
        color,
        rects,
        backgrounds: Array.from(backgrounds, (value) => "#" + value.toString(16).padStart(6, "0")),
        minimum: ratios.length ? Math.min(...ratios) : null,
      };
    });
    // Unpainted or clipped text supplies no evidence for a passing contrast ratio.
    const minimum =
      samples.length && samples.every((part) => part.minimum !== null)
        ? Math.min(...samples.map((part) => part.minimum!))
        : null;
    return { selector, samples, minimum };
  });
}

function collectBackgrounds(
  visible: PNG,
  background: PNG,
  rect: Pick<DOMRect, "left" | "right" | "top" | "bottom">,
  colors: Set<number>,
) {
  // Text bounds use CSS pixels, matching the screenshot scale. Clip them to the viewport.
  const left = Math.max(0, Math.floor(rect.left));
  const right = Math.min(background.width, Math.ceil(rect.right));
  const bottom = Math.min(background.height, Math.ceil(rect.bottom));
  for (let y = Math.max(0, Math.floor(rect.top)); y < bottom; y++) {
    const rowStart = y * background.width;
    collectRowColors(visible.data, background.data, rowStart + left, rowStart + right, colors);
  }
}

function collectRowColors(
  visible: Buffer,
  background: Buffer,
  start: number,
  end: number,
  colors: Set<number>,
) {
  // PNG stores four bytes per pixel. Compare RGBA and retain the background RGB beneath the glyph.
  for (let pixel = start; pixel < end; pixel++) {
    const offset = 4 * pixel;
    if (visible.readUInt32BE(offset) !== background.readUInt32BE(offset)) {
      colors.add(background.readUIntBE(offset, 3));
    }
  }
}
