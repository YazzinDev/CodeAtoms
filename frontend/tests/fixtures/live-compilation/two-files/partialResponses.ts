import responsePayload from "./response.json";

function traceWithoutStages(omittedStages: readonly string[]) {
  const representations = responsePayload.trace.representations.filter(
    (representation) => !omittedStages.includes(representation.displayName),
  );
  const fragmentIds = new Set(
    representations.flatMap((representation) =>
      representation.fragments.map((fragment) => fragment.id),
    ),
  );
  const relations = responsePayload.trace.relations.filter((relation) =>
    [...relation.sources, ...relation.targets].every((fragmentId) => fragmentIds.has(fragmentId)),
  );
  return { ...responsePayload.trace, representations, relations };
}

export const responseWithoutBinary = {
  trace: traceWithoutStages(["Binary"]),
  warnings: [{ code: "HACK_ROM_LIMIT_EXCEEDED", message: "Binary output is unavailable." }],
};

export const responseWithIncompleteMappings = {
  trace: traceWithoutStages(["Hack", "Binary"]),
  warnings: [
    {
      code: "INCOMPLETE_VM_HACK_MAPPINGS",
      message: "VM-to-Hack mappings are incomplete. Hack and binary output are unavailable.",
    },
  ],
};
