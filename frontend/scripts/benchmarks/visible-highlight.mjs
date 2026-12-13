/**
 * Measures how long the explorer takes to show a hover preview or a confirmed
 * selection. Each measurement ends at the first browser frame that matches
 * the reference highlight in every panel included in that measurement.
 */
import assert from "node:assert/strict";
import { PNG } from "pngjs";

const selectionLayers = [
  ".fragment-highlight",
  ".fragment-contextual",
  ".tree-highlight-layer--direct",
  ".tree-highlight-layer--contextual",
].join(", ");
const previewLayers = [
  ".fragment-preview",
  ".fragment-preview-contextual",
  ".tree-highlight-layer--preview-direct",
  ".tree-highlight-layer--preview-contextual",
].join(", ");

function differs(image, reference, offset, tolerance) {
  return [0, 1, 2].some(
    (channel) => Math.abs(image[offset + channel] - reference[offset + channel]) > tolerance,
  );
}

/** A sample must distinguish the highlight from both the starting view and the hidden overlay. */
function panelSamples(bounds, before, selected, hidden) {
  const samples = [];
  for (let y = bounds.top; y < bounds.bottom; y += 2) {
    for (let x = bounds.left; x < bounds.right; x += 2) {
      const offset = (y * selected.width + x) * 4;
      if (
        differs(hidden.data, selected.data, offset, 12) &&
        differs(before.data, selected.data, offset, 12)
      ) {
        samples.push(offset);
      }
    }
  }
  assert.ok(samples.length > 0, "No visible highlight pixels in " + bounds.name);
  return samples;
}

function agrees(frame, reference, samples) {
  return samples.every((panel) => {
    let count = 0;
    for (const offset of panel) {
      if (!differs(frame.data, reference.data, offset, 10)) {
        count++;
      }
    }
    return count / panel.length >= 0.9;
  });
}

async function prepareInteraction(page, row, action) {
  await page.keyboard.press("Escape");
  await page.mouse.move(1, 1);
  await row.scrollIntoViewIfNeeded();
  if (action === "click") {
    await row.hover();
  }
  await page.locator(".fragment-highlight").first().waitFor({ state: "hidden" });
  await page.evaluate(
    () => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))),
  );
}

async function calibrate(page, row, panels, action, layers) {
  await prepareInteraction(page, row, action);
  const before = PNG.sync.read(await page.screenshot());
  await row[action]();
  const bounds = [];
  for (const name of panels) {
    const panel = page.getByRole("region", { name, exact: true });
    await panel.locator(layers).first().waitFor({ state: "attached" });
    const box = await panel.boundingBox();
    assert.ok(box, "Missing panel " + name);
    bounds.push({
      name,
      left: Math.max(0, Math.ceil(box.x)),
      top: Math.max(0, Math.ceil(box.y)),
      right: Math.min(before.width, Math.floor(box.x + box.width)),
      bottom: Math.min(before.height, Math.floor(box.y + box.height)),
    });
  }
  await page.waitForTimeout(300);
  const selected = PNG.sync.read(await page.screenshot());
  const hidden = PNG.sync.read(
    await page.screenshot({ style: layers + " { visibility: hidden !important }" }),
  );
  return {
    reference: selected,
    samples: bounds.map((box) => panelSamples(box, before, selected, hidden)),
  };
}

/** CDP supplies presentation timestamps for frames, independent of when Node decodes them. */
async function measureInteraction(page, cdp, row, calibration, action) {
  await prepareInteraction(page, row, action);
  const frames = [];
  const onFrame = (frame) => {
    frames.push(frame);
    void cdp.send("Page.screencastFrameAck", { sessionId: frame.sessionId }).catch(() => {});
  };
  cdp.on("Page.screencastFrame", onFrame);
  try {
    await cdp.send("Page.startScreencast", { format: "png", everyNthFrame: 1 });
    await page.waitForTimeout(100);
    await row.evaluate(
      (element, eventName) => {
        window.benchmarkPointerTime = null;
        element.addEventListener(
          eventName,
          (event) => {
            window.benchmarkPointerTime = performance.timeOrigin + event.timeStamp;
          },
          { capture: true, once: true },
        );
      },
      action === "click" ? "pointerdown" : "pointermove",
    );
    await row[action]();
    await page.waitForTimeout(300);
    const start = await page.evaluate(() => window.benchmarkPointerTime);
    assert.ok(Number.isFinite(start), "Missing pointer event");
    const before = frames.filter((f) => f.metadata.timestamp * 1000 < start).at(-1);
    const matches = (f) =>
      agrees(
        PNG.sync.read(Buffer.from(f.data, "base64")),
        calibration.reference,
        calibration.samples,
      );
    assert.ok(before && !matches(before), "Missing a clear frame before " + action);
    const painted = frames.find((f) => f.metadata.timestamp * 1000 >= start && matches(f));
    assert.ok(painted, "No matching frame after " + action);
    return painted.metadata.timestamp * 1000 - start;
  } finally {
    await cdp.send("Page.stopScreencast");
    cdp.off("Page.screencastFrame", onFrame);
  }
}

export const repetitions = 10;

export async function measureHighlights(browser, url, sources, sourceFile, scenarios, hasWarnings) {
  const page = await browser.newPage({
    viewport: { width: 1920, height: 900 },
    deviceScaleFactor: 1,
    reducedMotion: "reduce",
  });
  page.setDefaultTimeout(90000);
  try {
    await page.goto(url);
    await page.getByRole("tab", { name: "AddOne.jack", exact: true }).waitFor();
    await page.locator('input[type="file"]').setInputFiles(
      sources.map((source) => ({
        name: source.sourceFileName,
        mimeType: "text/plain",
        buffer: Buffer.from(source.sourceCode),
      })),
    );
    if (hasWarnings) {
      await page
        .getByRole("dialog", { name: "Compilation completed with warnings" })
        .getByRole("button", { name: "Dismiss" })
        .click();
    }
    await page.getByRole("tab", { name: sourceFile, exact: true }).click();
    await page.evaluate(() => document.fonts.ready);
    const cdp = await page.context().newCDPSession(page);
    const results = [];
    for (const scenario of scenarios) {
      const viewer = page.getByRole("application", { name: scenario.panel, exact: true });
      let row;
      if (scenario.panel === "AST") {
        row = viewer.locator('[id$="-row-' + scenario.index + '"] .representation-tree__label');
        assert.equal(await row.textContent(), scenario.label);
      } else {
        const line = viewer
          .locator(".cm-line")
          .filter({ hasText: new RegExp("^" + scenario.label + "$") })
          .first();
        row = line.getByText(scenario.label.split(" ")[0], { exact: true }).first();
      }
      console.log("  " + scenario.panel + " " + scenario.label + " (" + scenario.id + ")");
      const times = { click: [], hover: [] };
      for (const [action, layers] of [
        ["click", selectionLayers],
        ["hover", previewLayers],
      ]) {
        const calibration = await calibrate(page, row, scenario.panels, action, layers);
        for (let run = 0; run < repetitions; run++) {
          times[action].push(await measureInteraction(page, cdp, row, calibration, action));
        }
      }
      results.push({ ...scenario, times });
    }
    return results;
  } finally {
    await page.close();
  }
}
