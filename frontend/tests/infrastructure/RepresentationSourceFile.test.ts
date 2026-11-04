import { describe, expect, it } from "vitest";
import { RepresentationApiDtoSchema } from "../../src/infrastructure/api/dto/RepresentationApiDto";
import { RepresentationApiMapper } from "../../src/infrastructure/api/mapper/RepresentationApiMapper";
import { Stage } from "../../src/domain/model/representation/Stage";
import { checkCompilationTrace } from "../../src/domain/services/TraceValidator";
import type { RepresentationApiDto } from "../../src/infrastructure/api/dto/RepresentationApiDto";

const sharedRepresentation: RepresentationApiDto = {
  id: "PROGRAM_BINARY",
  stage: Stage.BINARY,
  sequenceNumber: 4,
  content: { text: "", fragmentMappings: [] },
  fragments: [],
};

describe("Representation source filenames", () => {
  it("preserves per-file representations at the same stage and sequence", () => {
    const representations = ["Main.jack", "Helper.jack"].map((sourceFile: string) =>
      RepresentationApiMapper.toDomain(
        RepresentationApiDtoSchema.parse({
          ...sharedRepresentation,
          id: `AST_${sourceFile}`,
          sourceFile,
          stage: Stage.AST,
          sequenceNumber: 1,
          content: { roots: [] },
        }),
      ),
    );

    expect(representations.map((representation) => representation.sourceFile)).toEqual([
      "Main.jack",
      "Helper.jack",
    ]);
    expect(
      checkCompilationTrace({
        optimizationSteps: [],
        representations,
        relations: [],
      }).isValid,
    ).toBe(true);
    expect(
      representations
        .map(RepresentationApiMapper.toDto)
        .map((representation) => representation.sourceFile),
    ).toEqual(["Main.jack", "Helper.jack"]);
  });

  it("keeps sourceFile absent for a shared representation in both mapping directions", () => {
    const representation = RepresentationApiMapper.toDomain(
      RepresentationApiDtoSchema.parse(sharedRepresentation),
    );
    expect(representation).not.toHaveProperty("sourceFile");
    expect(RepresentationApiMapper.toDto(representation)).not.toHaveProperty("sourceFile");
  });

  it.each(["", " ", "\t", "\r\n"])("rejects blank filenames: %j", (sourceFile: string) => {
    expect(() =>
      RepresentationApiDtoSchema.parse({ ...sharedRepresentation, sourceFile }),
    ).toThrow();
    const representation = RepresentationApiMapper.toDomain({
      ...sharedRepresentation,
      sourceFile,
    });
    expect(
      checkCompilationTrace({
        optimizationSteps: [],
        representations: [representation],
        relations: [],
      }).isValid,
    ).toBe(false);
  });

  it("preserves filenames without trimming and rejects explicit null", () => {
    const sourceFile = " Main.jack ";
    expect(
      RepresentationApiDtoSchema.parse({ ...sharedRepresentation, sourceFile }).sourceFile,
    ).toBe(sourceFile);
    expect(() =>
      RepresentationApiDtoSchema.parse({ ...sharedRepresentation, sourceFile: null }),
    ).toThrow();
  });
});
