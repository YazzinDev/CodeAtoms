import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { writeReport } from "./evidence.mjs";

const root = fileURLToPath(new URL("../../", import.meta.url));
export const directory = join(root, "build/reports");

export function revision() {
  const git = (...args) =>
    execFileSync("git", args, {
      cwd: root,
      encoding: "utf8",
      stdio: ["ignore", "pipe", "ignore"],
    }).trim();
  try {
    return (
      git("rev-parse", "--short", "HEAD") + (git("status", "--porcelain") ? " (local edits)" : "")
    );
  } catch {
    return "Unknown";
  }
}

export function evidence(path) {
  return join(directory, "evidence", path);
}

export function taskOutput(path) {
  return join(process.env.REPORT_OUTPUT ?? join(root, "build/report-inputs"), path);
}

function readJson(file) {
  const contents = existsSync(file) && readFileSync(file, "utf8").trim();
  return contents ? JSON.parse(contents) : undefined;
}

export function read(path) {
  return readJson(evidence(path));
}

// An interrupted producer can leave a partial JSON file. Keep the published copy intact.
export function readOutput(path) {
  try {
    return readJson(taskOutput(path));
  } catch (error) {
    if (!(error instanceof SyntaxError)) {
      throw error;
    }
    console.error(`Invalid task output in ${path}: ${error.message}`);
    return undefined;
  }
}

export function record(path, result) {
  mkdirSync(evidence(path), { recursive: true });
  const run = { date: new Date().toISOString(), revision: revision(), ...result };
  writeReport(evidence(path + "/run.json"), JSON.stringify(run, null, 2) + "\n");
}

export function table({ title, headings, rows, textColumns = 1 }) {
  const markdown = [headings, headings.map((_, i) => (i < textColumns ? "---" : "---:")), ...rows]
    .map((cells) => "| " + cells.join(" | ") + " |")
    .join("\n");
  return title ? `### ${title}\n\n${markdown}` : markdown;
}

export function number(value) {
  return value.toLocaleString("en-US");
}

export function link(label, path) {
  return `[${label}](evidence/${path})`;
}

// A report can draw on several independent tasks. Keep the date and revision of each one.
export function document(title, runs, summary, resultTables, scope, commands) {
  const recorded = runs.filter(Boolean);
  if (!recorded.length) {
    return { title };
  }
  const status = recorded.some((run) => run.failedTask)
    ? "Failed"
    : recorded.length < runs.length || recorded.some((run) => run.partial)
      ? "Partial"
      : "Complete";
  const reportRevision =
    new Set(recorded.map((run) => run.revision)).size === 1 ? recorded[0].revision : "Mixed";
  const dates = recorded.map((run) => run.date.slice(0, 10)).sort();
  const date = dates[0] === dates.at(-1) ? dates[0] : dates[0] + " to " + dates.at(-1);
  const sources = recorded.map((run) => {
    const time =
      dates[0] === dates.at(-1) ? run.date.slice(11, 19) : run.date.slice(0, 19).replace("T", " ");
    const version = reportRevision === "Mixed" ? " · " + run.revision : "";
    const failure = run.failedTask ? " · Failed" : "";
    return `- ${run.source} · ${time} UTC${version}${failure}`;
  });
  const results = resultTables.filter(({ rows }) => rows.length).map(table);
  const markdown =
    [
      "# " + title,
      `**${status}.** ${summary}`,
      results.length && "## Results",
      ...results,
      "## Scope and limits",
      ...scope,
      "## Run and evidence",
      commands,
      reportRevision === "Mixed"
        ? "Results from different revisions."
        : date + " · " + reportRevision,
      sources.join("\n"),
      "[All reports](index.md)",
    ]
      .filter(Boolean)
      .join("\n\n") + "\n";
  return { title, status, summary, date, revision: reportRevision, markdown };
}

export function publish(reports) {
  mkdirSync(directory, { recursive: true });
  const rows = [];
  for (const [name, report] of Object.entries(reports)) {
    const { title, status, summary, date, markdown } = report;
    if (!markdown) {
      rows.push([title, "Not run", "No results recorded.", "—", "—"]);
      continue;
    }
    const path = join(directory, name + ".md");
    if (!existsSync(path) || readFileSync(path, "utf8") !== markdown) {
      writeReport(path, markdown);
    }
    rows.push([`[${title}](${name}.md)`, status, summary, date, report.revision]);
  }
  const index = [
    "# CodeAtoms reports",
    "Working tree at publication · " + revision(),
    table({
      headings: ["Report", "Run", "Main result", "Date (UTC)", "Revision"],
      rows,
      textColumns: 5,
    }),
    "Each report shows the latest results for its tasks. A partial report has missing or skipped checks, a filtered selection or separate coverage runs.",
    "Run `make reports` from the repository root to refresh all five reports.",
  ];
  writeReport(join(directory, "index.md"), index.join("\n\n") + "\n");
  console.log("build/reports/index.md");
}
