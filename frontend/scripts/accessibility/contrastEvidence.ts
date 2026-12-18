import type { Scan } from "../../tests/presentation/support/axeChecks";

const reasonLabels: Record<string, string> = {
  bgOverlap: "Overlapping element",
  bgGradient: "Background gradient",
  shortTextContent: "Single character",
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
    "Known AAA text violations and incomplete AAA checks from axe. An incomplete check needs review even when axe supplies a ratio.",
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
  const lines = aaaFindings(scans);
  if (!cases.length) {
    return lines;
  }
  const reasons = new Set(cases.map((item) => item.reason));
  function summaryRow(label: string, group: typeof cases) {
    const measured = group.flatMap((item) => (item.minimum === null ? [] : [item.minimum]));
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
    return `| ${index + 1} | <code>${text}</code> | ${position} | ${item.reason} | ${item.nullPass ? "Yes" : "No"} | ${ratio} | ${verdict(item.minimum)} |`;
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
