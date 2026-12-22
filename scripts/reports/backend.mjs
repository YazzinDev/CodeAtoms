import { existsSync, readFileSync } from "node:fs";
import { publishEvidence } from "./evidence.mjs";
import { evidence, link, read, readOutput, record, taskOutput } from "./report.mjs";
import { refresh } from "./index.mjs";

const task = process.argv[2];
const data = task !== "combined" && JSON.parse(readFileSync(0, "utf8"));
if (task === "coverage") {
  const mappingMissing = !existsSync("src/test/resources/local-mappings/vm-hack-mappings.json");
  const metrics =
    data.LINE && existsSync(taskOutput("coverage/backend/html/index.html")) ? data : undefined;
  if (metrics) {
    publishEvidence(taskOutput("coverage/backend"), evidence("coverage/backend"));
  }
  record("coverage/backend", {
    metrics,
    mappingMissing,
    batch: process.env.REPORT_BATCH,
    failedTask: !metrics,
    partial: mappingMissing || !process.env.REPORT_BATCH,
    source: metrics
      ? link("JaCoCo", "coverage/backend/html/index.html") +
        " · " +
        link("XML", "coverage/backend/coverage.xml")
      : "JaCoCo",
  });
} else if (task !== "combined") {
  const path = "tests/backend/" + task;
  // An up-to-date Gradle suite keeps its original run date and revision.
  const html = path + "/html/index.html";
  const cached = data.cached && existsSync(evidence(html)) && read(path + "/run.json");
  if (!cached) {
    const hasReport = data.total > 0 && existsSync(taskOutput(html));
    if (hasReport) {
      publishEvidence(taskOutput(path), evidence(path));
    }
    const source = hasReport ? link(task, html) : task;
    const hasTraces = task === "traceEvaluationTest" && !!readOutput("traces/results.json");
    if (hasTraces) {
      publishEvidence(taskOutput("traces"), evidence("traces"));
    }
    record(path, {
      ...data,
      hasTraces,
      partial:
        !!data.skipped ||
        data.filtered ||
        !data.total ||
        (task === "traceEvaluationTest" && !hasTraces),
      source: hasTraces
        ? source + " · " + link("Case data and mapping fingerprint", "traces/results.json")
        : source,
    });
  }
}
refresh(task === "combined");
