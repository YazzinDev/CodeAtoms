import { describe, expect, it } from "vitest";
import { checkCompilationTrace } from "../../../../src/domain/services/TraceValidator";
import { RepresentationApiDtoSchema } from "../../../../src/infrastructure/api/dto/RepresentationApiDto";
import { RepresentationDbDtoSchema } from "../../../../src/infrastructure/persistence/dto/RepresentationDbDto";

const representation = {
  sources: [],
  id: "SOURCE",
  stage: "PASCAL_SOURCE",
  sequenceNumber: 0,
  content: { text: "", fragmentTextMappings: [], lineNumberMappings: [] },
  fragments: [],
};

describe("Representation stage identifiers", () => {
  it("preserves producer-defined stages in API and database records", () => {
    expect(RepresentationApiDtoSchema.parse(representation).stage).toBe("PASCAL_SOURCE");
    expect(RepresentationDbDtoSchema.parse(representation).stage).toBe("PASCAL_SOURCE");
    expect(
      checkCompilationTrace({
        representations: [representation],
        relations: [],
        optimizationSteps: [],
      }).isValid,
    ).toBe(true);
  });

  it.each(["", " ", "\t", "\r\n"])("rejects blank stages at every boundary: %j", (stage) => {
    const invalidRepresentation = { ...representation, stage };

    expect(RepresentationApiDtoSchema.safeParse(invalidRepresentation).success).toBe(false);
    expect(RepresentationDbDtoSchema.safeParse(invalidRepresentation).success).toBe(false);
    expect(
      checkCompilationTrace({
        representations: [invalidRepresentation],
        relations: [],
        optimizationSteps: [],
      }).errors,
    ).toContainEqual(expect.objectContaining({ code: "BLANK_STAGE" }));
  });
});
