import axe from "axe-core";
import type { Scan } from "../../tests/presentation/support/axeChecks";

// axe encodes criterion numbers as wcag146 or wcag1412, separately from level tags.
const criteriaByRule = new Map(
  axe.getRules().map(({ ruleId, tags }) => {
    const numbers = tags
      .filter((tag) => /^wcag\d{3,4}$/.test(tag))
      .map((tag) => tag.replace(/^wcag(\d)(\d)(\d+)$/, "$1.$2.$3"));
    return [ruleId, numbers.join(", ") || "Unmapped"];
  }),
);

function criteria(rule: string) {
  return criteriaByRule.get(rule) ?? "Unmapped";
}

const reasonLabels: Record<string, string> = {
  bgOverlap: "Overlapping element",
  bgGradient: "Background gradient",
  shortTextContent: "Single character",
  pseudoContent: "Pseudo-element",
  elmPartiallyObscured: "Partially obscured text",
};

function cell(value: string) {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll("|", "&#124;")
    .replace(/\s+/g, " ")
    .trim();
}

function reason(target: Scan["required"]["incomplete"][number]["targets"][number]) {
  return reasonLabels[target.messageKey ?? ""] ?? cell(target.reason ?? "Unknown");
}

function ruleRows(view: string, level: string, findings: Scan["required"]) {
  // One code color can affect many tokens in a single view. Keep all selectors in results.json.
  const groups = new Map<
    string,
    { first: Scan["required"]["violations"][number]; count: number }
  >();
  for (const violation of findings.violations) {
    const key = violation.pair
      ? `${violation.rule} ${violation.pair} ${violation.ratio}`
      : `${violation.rule} ${violation.selector}`;
    const group = groups.get(key) ?? { first: violation, count: 0 };
    group.count++;
    groups.set(key, group);
  }
  const rows = Array.from(groups.values(), ({ first: violation, count }) => {
    const detail = violation.pair
      ? `${violation.pair} (${violation.ratio ?? "n/a"} to 1)`
      : violation.reason;
    const target = `<code>${cell(violation.selector)}</code>`;
    const label = count > 1 ? `${count} targets, first ${target}` : target;
    return `| ${view} | ${criteria(violation.rule)} | ${level} | Violation | ${violation.rule} | ${label} | ${cell(detail)} |`;
  });
  for (const finding of findings.incomplete) {
    // Text checks have their own summary and screenshot evidence.
    if (finding.rule === "color-contrast" || finding.rule === "color-contrast-enhanced") {
      continue;
    }
    for (const target of finding.targets) {
      rows.push(
        `| ${view} | ${criteria(finding.rule)} | ${level} | Incomplete | ${finding.rule} | <code>${cell(target.selector)}</code> | ${reason(target)} |`,
      );
    }
  }
  return rows;
}

function knownRows(view: string, findings: Scan["enhanced"]) {
  const counts = new Map<string, number>();
  for (const finding of findings.known) {
    const row = `${finding.component} | ${finding.pair} (${finding.ratio ?? "n/a"} to 1)`;
    counts.set(row, (counts.get(row) ?? 0) + 1);
  }
  return Array.from(
    counts,
    ([row, count]) =>
      `| ${view} | ${criteria("color-contrast-enhanced")} | AAA | Violation | color-contrast-enhanced | ${row} · ${count}× |`,
  );
}

function ruleDetails(scans: Scan[]) {
  const rows = scans.flatMap((scan) => {
    const view = `${scan.view} · ${scan.width}`;
    return [
      ...ruleRows(view, "A/AA", scan.required),
      ...ruleRows(view, "AAA", scan.enhanced),
      ...knownRows(view, scan.enhanced),
    ];
  });
  if (!rows.length) {
    return [];
  }
  return [
    "#### WCAG criteria by application state",
    "",
    "| View and width | WCAG | Level | Result | axe rule | Target | Detail |",
    "| --- | --- | --- | --- | --- | --- | --- |",
    ...rows,
    "",
  ];
}

/** Report measured shortfalls separately from axe results for the same text. */
function contrastShortfalls(scans: Scan[]) {
  const rows: string[] = [];
  for (const scan of scans) {
    for (const [index, item] of scan.samples.entries()) {
      const ratio = item.minimum;
      // Only a measured value can establish a shortfall.
      if (item.estimateOnly || ratio === null || ratio >= 7) {
        continue;
      }
      const text = item.samples.map((part) => part.text).join("");
      const missed = ratio < 4.5 ? "1.4.3 (AA), 1.4.6 (AAA)" : "1.4.6 (AAA)";
      rows.push(
        `| ${scan.view} · ${scan.width} | ${missed} | ${index + 1} | <code>${cell(text)}</code> | ${displayRatio(ratio)} |`,
      );
    }
  }
  if (!rows.length) {
    return [];
  }
  return [
    "#### Text below the measured contrast thresholds",
    "",
    "Case numbers refer to the individual text checks in this view and mode. These measurements use the thresholds for normal text and do not change the axe counts.",
    "",
    "| View and width | WCAG threshold missed | Case | Text | Ratio to 1 |",
    "| --- | --- | ---: | --- | ---: |",
    ...rows,
    "",
  ];
}

/** Keep known violations distinct from targets axe leaves for review. */
function aaaFindings(scans: Scan[]) {
  const counts = new Map<string, number>();
  for (const scan of scans) {
    for (const finding of scan.enhanced.known) {
      const row = `Violation | ${finding.component} | ${finding.pair} | ${finding.ratio ?? "n/a"}`;
      counts.set(row, (counts.get(row) ?? 0) + 1);
    }
    for (const rule of scan.enhanced.incomplete) {
      if (rule.rule !== "color-contrast-enhanced") {
        continue;
      }
      for (const target of rule.targets) {
        const row = `Incomplete | ${reason(target)} | ${target.pair || "n/a"} | ${target.ratio ?? "n/a"}`;
        counts.set(row, (counts.get(row) ?? 0) + 1);
      }
    }
  }
  if (!counts.size) {
    return [];
  }
  return [
    "Known text contrasts accepted by the test and incomplete AAA checks from axe are grouped by color pair. An incomplete check needs review even when axe supplies a ratio.",
    "",
    "| axe result | Component or reason | Text on background | axe ratio to 1 | Checks |",
    "| --- | --- | --- | ---: | ---: |",
    ...Array.from(counts, ([row, count]) => `| ${row} | ${count} |`).sort(),
    "",
  ];
}

/** Match the two axe rules by selector within one view, width and contrast mode. */
function casesForScan(scan: Scan) {
  const targets = scan.required.incomplete
    .filter((rule) => rule.rule === "color-contrast")
    .flatMap((rule) => rule.targets);
  return scan.samples.map((sample) => {
    const target = targets.find((item) => item.selector === sample.selector);
    return {
      ...sample,
      reason: target ? reason(target) : "Unknown",
      nullPass: scan.enhanced.unmeasuredPasses.includes(sample.selector),
    };
  });
}

export function contrastSummary(scans: Scan[]) {
  const cases = scans.flatMap(casesForScan);
  const lines = [...ruleDetails(scans), ...aaaFindings(scans), ...contrastShortfalls(scans)];
  if (!cases.length) {
    return lines;
  }
  const reasons = new Set(cases.map((item) => item.reason));
  function summaryRow(label: string, group: typeof cases) {
    const measured = group.flatMap((item) =>
      item.estimateOnly || item.minimum === null ? [] : [item.minimum],
    );
    const below = measured.filter((ratio) => ratio < 7).length;
    const nullPasses = group.filter((item) => item.nullPass).length;
    return `| ${label} | ${group.length} | ${nullPasses} | ${measured.length} | ${below} |`;
  }
  return [
    ...lines,
    "The same element can be incomplete under AA and pass under AAA with a null ratio. The AAA pass count below includes only these matches. The screenshot measurements independently check the contrast against 7 to 1 for normal text.",
    "",
    "| Reason for incomplete AA check | Checks | AAA passes without ratio | Measured | Below 7 to 1 |",
    "| --- | ---: | ---: | ---: | ---: |",
    ...Array.from(reasons, (label) =>
      summaryRow(
        label,
        cases.filter((item) => item.reason === label),
      ),
    ),
    summaryRow("**Total**", cases),
    "",
    "[Individual text checks and screenshots](#individual-text-checks)",
    "",
  ];
}

/** Keep a value just below a WCAG threshold from rounding up to a passing ratio. */
export function displayRatio(minimum: number) {
  const rounded = minimum.toFixed(2);
  if ((minimum < 7 && rounded === "7.00") || (minimum < 4.5 && rounded === "4.50")) {
    return String(minimum);
  }
  return rounded;
}

function verdict(minimum: number | null) {
  if (minimum === null) {
    return "Unmeasured";
  }
  // Apply the thresholds before rounding the displayed ratio.
  if (minimum < 4.5) {
    return "Below AA";
  }
  return minimum < 7 ? "AA only" : "AAA";
}

function scanDetails(scan: Scan) {
  const mode = scan.mode === "more" ? "Higher contrast" : "Standard";
  const lines = [`### ${scan.view} · ${scan.width} px · ${mode}`, ""];
  if (scan.captures) {
    lines.push(
      `[Original](accessibility/${scan.captures.visible}) · [Background without sampled text](accessibility/${scan.captures.background})`,
      "",
    );
  }
  const rows = casesForScan(scan).map((item, index) => {
    const text = cell(item.samples.map((part) => part.text).join(""));
    const rect = item.samples[0]?.rects[0];
    const position = rect ? `${Math.floor(rect.left)}, ${Math.floor(rect.top)}` : "n/a";
    const ratio = item.minimum === null ? "n/a" : displayRatio(item.minimum);
    const result = item.estimateOnly ? "Estimate only" : verdict(item.minimum);
    return `| ${index + 1} | <code>${text}</code> | ${position} | ${item.reason} | ${item.nullPass ? "Yes" : "No"} | ${ratio} | ${result} |`;
  });
  return [
    ...lines,
    "| Case | Text | x, y | AA reason | AAA pass without ratio | Min ratio to 1 | Text contrast |",
    "| ---: | --- | --- | --- | --- | ---: | --- |",
    ...rows,
    "",
  ];
}

export function contrastAppendix(scans: Scan[]) {
  const measured = scans.filter((scan) => scan.samples.length);
  if (!measured.length) {
    return [];
  }
  return [
    "## Individual text checks",
    "",
    "Each case matches the same numbered entry in the scan’s `samples` array in [results.json](accessibility/results.json), counting from 1. Coordinates locate the first text rectangle from the top left of each screenshot in CSS pixels. The raw entries include selectors, rectangles, foreground colors, sampled backgrounds and unrounded ratios.",
    "",
    ...measured.flatMap(scanDetails),
    "",
  ];
}
