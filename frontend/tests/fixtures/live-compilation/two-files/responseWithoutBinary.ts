import responsePayload from "./response.json";

const representations = responsePayload.trace.representations.filter(
  (representation) => representation.displayName !== "Binary",
);
const fragmentIds = new Set(
  representations.flatMap((representation) =>
    representation.fragments.map((fragment) => fragment.id),
  ),
);
const relations = responsePayload.trace.relations.filter((relation) =>
  [...relation.sources, ...relation.targets].every((fragmentId) => fragmentIds.has(fragmentId)),
);

export const responseWithoutBinary = {
  trace: { ...responsePayload.trace, representations, relations },
  warnings: [{ code: "HACK_ROM_LIMIT_EXCEEDED", message: "Binary output is unavailable." }],
};
