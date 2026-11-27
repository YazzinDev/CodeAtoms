import { describe, expect, it } from "vitest";
import { checkCompilationTrace } from "../../../../src/domain/services/TraceValidator";
import { RepresentationApiDtoSchema } from "../../../../src/infrastructure/contract/dto/RepresentationApiDto";
import { RepresentationDbDtoSchema } from "../../../../src/infrastructure/persistence/dto/RepresentationDbDto";

const representation = {
  sources: [],
  id: "SOURCE",
  displayName: "PASCAL_SOURCE",

  content: { text: "", fragmentTextMappings: [], lineNumberMappings: [] },
  fragments: [],
};

describe("Representation display names", () => {
  it("preserves producer-defined names in API and database records", () => {
    expect(RepresentationApiDtoSchema.parse(representation).displayName).toBe("PASCAL_SOURCE");
    expect(RepresentationDbDtoSchema.parse(representation).displayName).toBe("PASCAL_SOURCE");
    expect(
      checkCompilationTrace({
        representations: [representation],
        relations: [],
        optimizationSteps: [],
      }).isValid,
    ).toBe(true);
  });

  it("requires a display name in API and database records", () => {
    const { displayName: _displayName, ...unnamedRepresentation } = representation;

    expect(RepresentationApiDtoSchema.safeParse(unnamedRepresentation).success).toBe(false);
    expect(RepresentationDbDtoSchema.safeParse(unnamedRepresentation).success).toBe(false);
  });

  it.each(["", " ", "\t", "\r\n"])("rejects blank names at every boundary: %j", (displayName) => {
    const invalidRepresentation = { ...representation, displayName };

    expect(RepresentationApiDtoSchema.safeParse(invalidRepresentation).success).toBe(false);
    expect(RepresentationDbDtoSchema.safeParse(invalidRepresentation).success).toBe(false);
    expect(
      checkCompilationTrace({
        representations: [invalidRepresentation],
        relations: [],
        optimizationSteps: [],
      }).errors,
    ).toContainEqual(expect.objectContaining({ code: "BLANK_DISPLAY_NAME" }));
  });
});
