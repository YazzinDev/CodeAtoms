/**
 * Times the search for related fragments in an indexed compilation trace. Every fragment
 * serves as the starting point, and each search must include that fragment in its result.
 * The report uses the median of three timed searches per fragment after one warm-up pass.
 */
import { performance } from "node:perf_hooks";
import assert from "node:assert/strict";

/** Percentiles use linear interpolation between adjacent ordered observations. */
export function statistics(samples) {
  assert.ok(samples.length > 0 && samples.every(Number.isFinite));
  const sorted = [...samples].sort((a, b) => a - b);
  const position = (sorted.length - 1) * 0.95;
  const lower = Math.floor(position);
  return [
    sorted[0],
    sorted.reduce((sum, n) => sum + n, 0) / sorted.length,
    sorted[lower] + (sorted[Math.ceil(position)] - sorted[lower]) * (position - lower),
    sorted.at(-1),
  ];
}

export function measureTraversals(trace, indices, traverse) {
  const ids = [...indices.fragmentById.keys()];
  const timings = Array.from({ length: 3 }, () => new Float64Array(ids.length));
  // Alternate the order so the same fragments do not always come first.
  for (let round = -1; round < timings.length; round++) {
    for (let index = 0; index < ids.length; index++) {
      const slot = round % 2 === 0 ? index : ids.length - 1 - index;
      const start = performance.now();
      const result = traverse(ids[slot], indices);
      const elapsed = performance.now() - start;
      if (!result.fragments.has(ids[slot])) {
        throw new Error("Missing start fragment " + ids[slot]);
      }
      if (round >= 0) {
        timings[round][slot] = elapsed;
      }
    }
  }
  const medians = ids.map(
    (_, slot) => timings.map((round) => round[slot]).sort((a, b) => a - b)[1],
  );
  const values = statistics(medians);
  const extreme = (value) => {
    const id = ids[medians.indexOf(value)];
    return indices.representationByFragmentId.get(id).displayName + " / " + id;
  };
  return {
    values,
    fastest: extreme(values[0]),
    slowest: extreme(values[3]),
    fragments: ids.length,
    relations: trace.relations.length,
  };
}
