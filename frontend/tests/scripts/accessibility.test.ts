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
      flagged: [{ rule: "color-contrast-enhanced", targets: [".line"] }],
      known: [
        { component: "Line numbers", selector: ".line", pair: "#6c6c6c on #f5f5f5", ratio: 4.81 },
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
  expect(markdown).toContain("| Violation | Line numbers | #6c6c6c on #f5f5f5 | 4.81 | 1 |");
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
