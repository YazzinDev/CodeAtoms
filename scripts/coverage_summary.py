"""Print combined JaCoCo and Vitest coverage after both test suites finish."""

import json
import xml.etree.ElementTree as ET
from pathlib import Path


ROOT = Path(__file__).resolve().parent.parent
JACOCO_REPORT = ROOT / "backend/build/reports/jacoco/coverage.xml"
VITEST_REPORT = ROOT / "frontend/build/reports/coverage/coverage-summary.json"
METRICS = (
    ("Lines", "LINE", "lines"),
    ("Branches", "BRANCH", "branches"),
    ("Methods / Functions", "METHOD", "functions"),
)


def format_coverage(covered: int, total: int) -> str:
    if total == 0:
        return "n/a"
    return f"{covered / total:.2%} ({covered}/{total})"


def main() -> None:
    # Only the report's direct counters cover all packages without counting classes twice.
    report = ET.parse(JACOCO_REPORT).getroot()
    backend = {counter.attrib["type"]: counter.attrib for counter in report.findall("counter")}
    frontend = json.loads(VITEST_REPORT.read_text(encoding="utf-8"))["total"]

    print("\nCoverage summary (covered/total)")
    row = "{:<19} {:>19} {:>19} {:>19}"
    print(row.format("Metric", "Backend", "Frontend", "Project"))
    for label, java_metric, web_metric in METRICS:
        java = backend[java_metric]
        web = frontend[web_metric]
        java_covered = int(java["covered"])
        java_total = java_covered + int(java["missed"])

        # Combine counts before rounding so each measured item has equal weight.
        project_covered = java_covered + web["covered"]
        project_total = java_total + web["total"]
        print(
            row.format(
                label,
                format_coverage(java_covered, java_total),
                format_coverage(web["covered"], web["total"]),
                format_coverage(project_covered, project_total),
            )
        )


if __name__ == "__main__":
    main()
