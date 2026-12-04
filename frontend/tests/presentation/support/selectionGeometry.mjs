import assert from "node:assert/strict";

export async function measureBoxes(locator) {
  return locator.evaluateAll((elements) =>
    elements.map((element) => {
      const { x, y, width, height } = element.getBoundingClientRect();
      return { x, y, width, height };
    }),
  );
}

export function assertSameBoxes(actual, expected) {
  assert.equal(actual.length, expected.length, "keyboard and selection box counts");
  for (let index = 0; index < actual.length; index++) {
    for (const dimension of ["x", "y", "width", "height"]) {
      assert.ok(
        Math.abs(actual[index][dimension] - expected[index][dimension]) < 1,
        `box ${index} ${dimension}: ${actual[index][dimension]} versus ${expected[index][dimension]}`,
      );
    }
  }
}
