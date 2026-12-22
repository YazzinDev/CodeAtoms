import {
  copyFileSync,
  existsSync,
  mkdirSync,
  readdirSync,
  renameSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { join } from "node:path";

// Readers always see a complete file, even while a task replaces its evidence.
export function writeReport(path, contents) {
  const temporary = path + "." + process.pid + ".tmp";
  writeFileSync(temporary, contents);
  renameSync(temporary, path);
}

// Gradle keeps the originals for its up-to-date checks. Publish only finished output.
export function publishEvidence(input, destination) {
  mkdirSync(destination, { recursive: true });
  for (const entry of readdirSync(input, { withFileTypes: true })) {
    const source = join(input, entry.name);
    const target = join(destination, entry.name);
    if (entry.isDirectory()) {
      publishEvidence(source, target);
      continue;
    }
    const temporary = target + "." + process.pid + ".tmp";
    copyFileSync(source, temporary);
    renameSync(temporary, target);
  }

  // The publisher owns run.json. All other files belong to the task.
  for (const name of readdirSync(destination)) {
    if (name !== "run.json" && !existsSync(join(input, name))) {
      rmSync(join(destination, name), { recursive: true });
    }
  }
}
