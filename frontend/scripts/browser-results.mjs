/** Keep the individual test results. Node reports the enclosing suite separately. */
export default async function* browserResults(events) {
  const tests = [];
  for await (const { type, data } of events) {
    if (type !== "test:pass" && type !== "test:fail") {
      continue;
    }
    if (data.details.type === "suite") {
      continue;
    }
    tests.push({
      name: data.name,
      failed: type === "test:fail",
      skipped: Boolean(data.skip || data.todo),
      error: data.details.error?.message,
    });
  }
  yield JSON.stringify(tests, null, 2) + "\n";
}
