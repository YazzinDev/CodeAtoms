import { describe, expect, it } from "vitest";
import { ADDED, REMOVED } from "../../../src/presentation/model/OptimizationChangeHighlight";
import { describeFragmentAnnouncement } from "../../../src/presentation/model/fragmentRelationDescription";

const parentByFragmentId = new Map([
  ["compute", "block"],
  ["destination", "compute"],
  ["source", "compute"],
]);

describe("fragment relationship descriptions", () => {
  it.each([
    { change: REMOVED, changed: ["block"], expected: "Destination. Related context. Removed." },
    {
      change: ADDED,
      changed: ["compute", "destination"],
      expected: "Destination. Related context. Added.",
    },
    { change: REMOVED, changed: ["source"], expected: "Destination. Related context." },
  ])(
    "keeps the closest match when $changed is marked $change.label",
    ({ change, changed, expected }) => {
      const announcement = describeFragmentAnnouncement({
        fragmentId: "destination",
        label: "Destination",
        parentByFragmentId,
        relation: {
          directFragmentIds: new Set(["block"]),
          contextualFragmentIds: new Set(["compute"]),
        },
        optimizationChange: { ...change, changedFragmentIds: new Set(changed) },
      });

      expect(announcement).toBe(expected);
    },
  );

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
        describeFragmentAnnouncement({
          fragmentId,
          label: "Instruction",
          relation: {
            directFragmentIds: new Set(direct),
            contextualFragmentIds: new Set(contextual),
          },
          parentByFragmentId,
        }),
      ).toBe(`Instruction. ${expected}.`);
    },
  );
});
