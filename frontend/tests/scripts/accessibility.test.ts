import { expect, it } from "vitest";
import { formatReport } from "../../scripts/accessibility/report";
import type { Scan } from "../presentation/support/axeChecks";

it("counts axe targets separately from measured contrasts and accepted AAA findings", () => {
  const results = {
    passed: [],
    inapplicable: [],
    known: [],
    violations: [],
    flagged: [],
    incomplete: [],
  };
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
            { selector: ".one", reason: "Overlap" },
            { selector: ".two", reason: "Short text" },
          ],
        },
      ],
    },
    enhanced: {
      ...results,
      flagged: [{ rule: "color-contrast-enhanced", targets: [".line"] }],
      known: ["#6c6c6c on #f5f5f5"],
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
  expect(markdown).not.toContain("| **Higher contrast** |");
});
