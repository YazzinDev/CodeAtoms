import { describe, expect, it } from "vitest";
import { describeFragmentRelation } from "../../../src/presentation/model/fragmentRelationDescription";

const parentByFragmentId = new Map([
  ["compute", "block"],
  ["destination", "compute"],
  ["source", "compute"],
]);

describe("fragment relationship descriptions", () => {
  it.each([
    {
      fragmentId: "destination",
      direct: ["destination"],
      contextual: [],
      expected: "Direct match",
    },
    { fragmentId: "destination", direct: ["block"], contextual: [], expected: "Direct match" },
    { fragmentId: "destination", direct: [], contextual: ["block"], expected: "Related context" },
    {
      fragmentId: "destination",
      direct: ["block"],
      contextual: ["destination"],
      expected: "Related context",
    },
    {
      fragmentId: "destination",
      direct: ["block"],
      contextual: ["compute"],
      expected: "Related context",
    },
    {
      fragmentId: "destination",
      direct: ["destination"],
      contextual: ["block"],
      expected: "Direct match",
    },
    { fragmentId: "outside", direct: ["block"], contextual: [], expected: "No match" },
    { fragmentId: "compute", direct: ["destination"], contextual: [], expected: "No match" },
    { fragmentId: "destination", direct: [], contextual: [], expected: "No match" },
  ])(
    "describes $fragmentId as $expected for direct $direct and contextual $contextual",
    ({ fragmentId, direct, contextual, expected }) => {
      expect(
        describeFragmentRelation(
          fragmentId,
          {
            directFragmentIds: new Set(direct),
            contextualFragmentIds: new Set(contextual),
          },
          parentByFragmentId,
        ),
      ).toBe(expected);
    },
  );
});
