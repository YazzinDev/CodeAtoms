import { describe, expect, it } from "vitest";
import { RepresentationApiDtoSchema } from "../../../../src/infrastructure/contract/dto/RepresentationApiDto";
import { RepresentationApiMapper } from "../../../../src/infrastructure/contract/mapper/RepresentationApiMapper";
import { checkCompilationTrace } from "../../../../src/domain/services/TraceValidator";
import type { RepresentationApiDto } from "../../../../src/infrastructure/contract/dto/RepresentationApiDto";

const sharedRepresentation: RepresentationApiDto = {
  id: "PROGRAM_BINARY",
  displayName: "Binary",
  sources: ["Main.jack", "Helper.jack"],
  content: { text: "", lineNumberMappings: [], fragmentTextMappings: [] },
  fragments: [],
};

describe("Representation sources", () => {
  it("preserves multiple source names through the API mapper", () => {
    const representation = RepresentationApiMapper.toDomain(
      RepresentationApiDtoSchema.parse(sharedRepresentation),
    );
    expect(representation.sources).toEqual(["Main.jack", "Helper.jack"]);
    expect(RepresentationApiMapper.toApiDto(representation)).toEqual(sharedRepresentation);
  });

  it.each(["", " ", "\t", "\r\n"])("rejects blank source names: %j", (sourceName) => {
    expect(
      RepresentationApiDtoSchema.safeParse({ ...sharedRepresentation, sources: [sourceName] })
        .success,
    ).toBe(false);
  });

  it("rejects repeated source names in the domain", () => {
    const representation = RepresentationApiMapper.toDomain({
      ...sharedRepresentation,
      sources: ["Main.jack", "Main.jack"],
    });
    expect(
      checkCompilationTrace({
        optimizationSteps: [],
        representations: [representation],
        relations: [],
      }).isValid,
    ).toBe(false);
  });

  it("preserves source names without trimming", () => {
    const dto = RepresentationApiDtoSchema.parse({
      ...sharedRepresentation,
      sources: [" Main.jack "],
    });
    expect(dto.sources).toEqual([" Main.jack "]);
  });
});
