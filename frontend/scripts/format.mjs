import { readFile, readdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { format } from "oxfmt";
import { consistentCalls } from "./consistent-calls.mjs";
import { memberChains } from "./member-chains.mjs";

const root = fileURLToPath(new URL("../", import.meta.url));
const { $schema: _schema, ...options } = JSON.parse(
  await readFile(path.join(root, ".oxfmtrc.json"), "utf8"),
);
const check = process.argv.includes("--check");

export async function formatSource(fileName, source, config = options) {
  const result = await format(fileName, source, config);
  if (result.errors.length > 0) {
    throw new Error(result.errors.map((error) => error.message).join("\n"));
  }
  return /\.[cm]?[jt]sx?$/.test(fileName)
    ? memberChains(consistentCalls(result.code, fileName, config.tabWidth ?? 2), fileName)
    : result.code;
}

async function* files(directory) {
  for (const entry of await readdir(directory, { withFileTypes: true })) {
    const fullPath = path.join(directory, entry.name);
    if (entry.isDirectory()) {
      yield* files(fullPath);
    } else if (/\.(?:[cm]?[jt]sx?|css|json|jsonc)$/.test(entry.name)) {
      yield fullPath;
    }
  }
}

async function main() {
  let changed = 0;
  for (const directory of ["src", "tests", "scripts", "benchmarks"]) {
    for await (const fileName of files(path.join(root, directory))) {
      const source = await readFile(fileName, "utf8");
      const formatted = await formatSource(fileName, source);
      if (source === formatted) {
        continue;
      }
      changed++;
      if (check) {
        console.error(path.relative(root, fileName));
      } else {
        await writeFile(fileName, formatted);
      }
    }
  }
  if (check && changed > 0) {
    process.exitCode = 1;
  }
  console.log(check ? `${changed} files need formatting.` : `Formatted ${changed} files.`);
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  await main();
}
