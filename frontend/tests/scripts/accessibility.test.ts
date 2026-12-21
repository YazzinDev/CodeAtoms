import { expect, it } from "vitest";
import { formatReport } from "../../scripts/accessibility/report";
import type { Scan } from "../presentation/support/axeChecks";

const results = {
  passed: [],
  unmeasuredPasses: [],
  inapplicable: [],
  known: [],
  violations: [],
  flagged: [],
  incomplete: [],
};

it("counts axe targets separately from measured contrasts and accepted AAA findings", () => {
  const scan: Scan = {
    view: "Example",
    width: 320,
    mode: "no-preference",
    required: {
      ...results,
      incomplete: [
        {
          rule: "color-contrast",
          targets: [
            { selector: ".one", reason: "Overlap", messageKey: "bgOverlap", pair: "", ratio: null },
            {
              selector: ".two",
              reason: "Short text",
              messageKey: "shortTextContent",
              pair: "",
              ratio: null,
            },
          ],
        },
      ],
    },
    enhanced: {
      ...results,
      flagged: [{ rule: "color-contrast-enhanced", targets: [".primary"] }],
      known: [
        {
          component: "Primary button",
          selector: ".primary",
          pair: "#ffffff on #006ab3",
          ratio: 5.65,
        },
      ],
      unmeasuredPasses: [".one"],
    },
    samples: [
      { selector: ".one", samples: [], minimum: 5.771 },
      { selector: ".two", samples: [], minimum: null },
    ],
  };
  const markdown = formatReport({
    complete: false,
    environment: {},
    suites: [{ file: "example.test.ts", tests: [{ state: "failed", name: "Incomplete sample" }] }],
    scans: [scan],
    outlines: [],
    routes: [],
    images: [],
  });
  expect(markdown).toContain("Incomplete run");
  expect(markdown).toContain("0 of 1 tests passed");
  expect(markdown).toContain("| **Standard** | 0 | 2 | 1 | 0 | 1 | 5.77 |");
  expect(markdown).toContain("| Violation | Primary button | #ffffff on #006ab3 | 5.65 | 1 |");
  expect(markdown).toContain(
    "| Example · 320 | 1.4.6 | AAA | Violation | color-contrast-enhanced | Primary button |",
  );
  expect(markdown).toContain("| Overlapping element | 1 | 1 | 1 | 1 |");
  expect(markdown).toContain("| Single character | 1 | 0 | 0 | 0 |");
  expect(markdown).toContain("| **Total** | 2 | 1 | 1 | 1 |");
  expect(markdown).toContain("| No | n/a | Unmeasured |");
  expect(markdown).not.toContain("### Higher contrast");
  expect(markdown).not.toContain("| **Higher contrast** |");
});

it("links each contrast case to the captured layers and evaluates the unrounded ratio", () => {
  const markdown = formatReport({
    complete: false,
    environment: {},
    suites: [],
    scans: [
      {
        view: "Selection",
        width: 768,
        mode: "more",
        required: {
          ...results,
          incomplete: [
            {
              rule: "color-contrast",
              targets: [
                {
                  selector: ".code",
                  reason: "Gradient",
                  messageKey: "bgGradient",
                  pair: "",
                  ratio: null,
                },
              ],
            },
          ],
        },
        enhanced: { ...results, unmeasuredPasses: [".code"] },
        captures: { visible: "text.png", background: "surface.png" },
        samples: [
          {
            selector: ".code",
            minimum: 6.999,
            samples: [
              {
                text: "x | y",
                rects: [{ left: 23.5, top: 45.25, right: 51, bottom: 60 }],
                color: "rgb(0, 0, 0)",
                backgrounds: ["#959595"],
                minimum: 6.999,
              },
            ],
          },
        ],
      },
    ],
    outlines: [],
    routes: [],
    images: [],
  });
  expect(markdown).toContain("| Background gradient | 1 | 1 | 1 | 1 |");
  expect(markdown).toContain(
    "| Selection · 768 | 1.4.6 (AAA) | 1 | <code>x &#124; y</code> | 6.999 |",
  );
  expect(markdown).toContain("### Selection · 768 px · Higher contrast");
  expect(markdown).toContain("[Original](accessibility/text.png)");
  expect(markdown).toContain("[Background without sampled text](accessibility/surface.png)");
  expect(markdown).toContain(
    "| 1 | <code>x &#124; y</code> | 23, 45 | Background gradient | Yes | 6.999 | AA only |",
  );
});

it("gives each contrast mode its own table and totals for the same view", () => {
  const view = { view: "Example", width: 320, required: results, enhanced: results };
  const markdown = formatReport({
    complete: true,
    environment: {},
    suites: [],
    scans: [
      {
        ...view,
        mode: "no-preference",
        samples: [{ selector: ".line", samples: [], minimum: 5.77 }],
      },
      { ...view, mode: "more", samples: [{ selector: ".line", samples: [], minimum: 7.08 }] },
    ],
    outlines: [],
    routes: [],
    images: [],
  });
  const [standard, higher] = markdown.split("### Higher contrast");
  expect(standard).toContain("### Standard\n\n| View and width in CSS pixels |");
  expect(standard).toContain("| Example · 320 | 0 | 0 | 0 | 0 | 1 | 5.77 |");
  expect(standard).toContain("| **Standard** | 0 | 0 | 0 | 0 | 1 | 5.77 |");
  expect(higher).toContain("\n\n| View and width in CSS pixels |");
  expect(higher).toContain("| Example · 320 | 0 | 0 | 0 | 0 | 1 | 7.08 |");
  expect(higher).toContain("| **Higher contrast** | 0 | 0 | 0 | 0 | 1 | 7.08 |");
});

it("reports failing axe rules and unresolved labels separately from accepted text pairs", () => {
  const size = {
    rule: "target-size",
    selector: 'input[placeholder="Replace"]',
    pair: "",
    ratio: undefined,
    reason: "Too small",
    helpUrl: "https://example.org/size",
  };
  const color = {
    ...size,
    rule: "color-contrast-enhanced",
    selector: ".status",
    pair: "#805500 on #ebf3f9",
    ratio: 5.81,
    reason: "Insufficient contrast",
  };
  const scan: Scan = {
    view: "Editor search",
    width: 1440,
    mode: "more",
    required: {
      ...results,
      violations: [size],
      flagged: [{ rule: size.rule, targets: [size.selector] }],
      incomplete: [
        {
          rule: "label-content-name-mismatch",
          targets: [
            {
              selector: "button",
              messageKey: undefined,
              reason: "Check label",
              pair: "",
              ratio: undefined,
            },
          ],
        },
      ],
    },
    enhanced: {
      ...results,
      violations: [color, { ...color, selector: ".other-status" }],
      flagged: [{ rule: color.rule, targets: [color.selector, ".other-status"] }],
    },
    samples: [],
  };
  const markdown = formatReport({
    complete: false,
    environment: {},
    suites: [],
    scans: [scan],
    outlines: [],
    routes: [],
    images: [],
  });
  expect(markdown).toContain("| **Higher contrast** | 1 | 1 | 2 | 0 | 0 | n/a |");
  expect(markdown).toContain(
    '| Editor search · 1440 | 2.5.8 | A/AA | Violation | target-size | <code>input[placeholder="Replace"]</code> | Too small |',
  );
  expect(markdown).toContain(
    "| Editor search · 1440 | 2.5.3 | A/AA | Incomplete | label-content-name-mismatch | <code>button</code> | Check label |",
  );
  expect(markdown).toContain(
    "| Editor search · 1440 | 1.4.6 | AAA | Violation | color-contrast-enhanced | 2 targets, first <code>.status</code> | #805500 on #ebf3f9 (5.81 to 1) |",
  );
});

it("keeps the temporary compilation tint out of the measured WCAG findings", () => {
  const markdown = formatReport({
    complete: true,
    environment: {},
    suites: [],
    scans: [
      {
        view: "Compilation in progress",
        width: 1440,
        mode: "no-preference",
        required: results,
        enhanced: results,
        samples: [
          { selector: ".line", samples: [], minimum: 4.28, estimateOnly: true },
          { selector: ".other", samples: [], minimum: 4.49 },
        ],
      },
    ],
    outlines: [],
    routes: [],
    images: [],
  });
  expect(markdown).toContain("| **Standard** | 0 | 0 | 0 | 0 | 1 | 4.49 |");
  expect(markdown).toContain("| 4.28 | Estimate only |");
  expect(markdown).not.toContain("| 1.4.3 (AA), 1.4.6 (AAA) | 1 |");
  expect(markdown).toContain("| Compilation in progress · 1440 | 1.4.3 (AA), 1.4.6 (AAA) | 2 |");
});
