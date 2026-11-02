import { describe, expect, it } from "vitest";
import { RepresentationDtoSchema } from "../../src/infrastructure/dto/RepresentationDto";
import { RepresentationMapper } from "../../src/infrastructure/mapper/RepresentationMapper";
import { Stage } from "../../src/domain/model/representation/Stage";
import { checkCompilationTrace } from "../../src/domain/services/TraceValidator";
import type { RepresentationDto } from "../../src/infrastructure/dto/RepresentationDto";

const sharedRepresentation: RepresentationDto = {
  id: "PROGRAM_BINARY",
  stage: Stage.BINARY,
  sequenceNumber: 4,
  content: { text: "", fragmentMappings: [] },
  fragments: [],
};

describe("Representation source filenames", () => {
  it("preserves per-file representations at the same stage and sequence", () => {
    const representations = ["Main.jack", "Helper.jack"].map((sourceFile: string) =>
      RepresentationMapper.toDomain(
        RepresentationDtoSchema.parse({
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
        .map(RepresentationMapper.toDto)
        .map((representation) => representation.sourceFile),
    ).toEqual(["Main.jack", "Helper.jack"]);
  });

  it("keeps sourceFile absent for a shared representation in both mapping directions", () => {
    const representation = RepresentationMapper.toDomain(
      RepresentationDtoSchema.parse(sharedRepresentation),
    );
    expect(representation).not.toHaveProperty("sourceFile");
    expect(RepresentationMapper.toDto(representation)).not.toHaveProperty("sourceFile");
  });

  it.each(["", " ", "\t", "\r\n"])("rejects blank filenames: %j", (sourceFile: string) => {
    expect(() => RepresentationDtoSchema.parse({ ...sharedRepresentation, sourceFile })).toThrow();
    const representation = RepresentationMapper.toDomain({ ...sharedRepresentation, sourceFile });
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
    expect(RepresentationDtoSchema.parse({ ...sharedRepresentation, sourceFile }).sourceFile).toBe(
      sourceFile,
    );
    expect(() =>
      RepresentationDtoSchema.parse({ ...sharedRepresentation, sourceFile: null }),
    ).toThrow();
  });
});
