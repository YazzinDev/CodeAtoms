import { describe, expect, it } from "vitest";
import { RepresentationApiDtoSchema } from "../../../../src/infrastructure/api/dto/RepresentationApiDto";
import { RepresentationApiMapper } from "../../../../src/infrastructure/api/mapper/RepresentationApiMapper";
import { JackStage } from "../../../../src/domain/model/representation/JackStage";
import { checkCompilationTrace } from "../../../../src/domain/services/TraceValidator";
import type { RepresentationApiDto } from "../../../../src/infrastructure/api/dto/RepresentationApiDto";

const sharedRepresentation: RepresentationApiDto = {
  id: "PROGRAM_BINARY",
  stage: JackStage.BINARY,
  sequenceNumber: 4,
  content: { text: "", fragmentMappings: [] },
  fragments: [],
};

describe("Representation source filenames", () => {
  it("preserves per-file representations at the same stage and sequence", () => {
    // Arrange
    const sourceFiles = ["Main.jack", "Helper.jack"];
    const dtos = sourceFiles.map((sourceFile) => ({
      ...sharedRepresentation,
      id: `AST_${sourceFile}`,
      sourceFile,
      stage: JackStage.AST,
      sequenceNumber: 1,
      content: { roots: [] },
    }));

    // Act
    const representations = dtos.map((dto) =>
      RepresentationApiMapper.toDomain(RepresentationApiDtoSchema.parse(dto)),
    );
    const validation = checkCompilationTrace({
      optimizationSteps: [],
      representations,
      relations: [],
    });
    const restoredDtos = representations.map(RepresentationApiMapper.toDto);

    // Assert
    expect(representations.map((representation) => representation.sourceFile)).toEqual(sourceFiles);
    expect(validation).toMatchObject({ isValid: true, errors: [] });
    expect(restoredDtos).toEqual(dtos);
  });

  it("keeps sourceFile absent for a shared representation in both mapping directions", () => {
    // Arrange
    const dto = structuredClone(sharedRepresentation);

    // Act
    const representation = RepresentationApiMapper.toDomain(RepresentationApiDtoSchema.parse(dto));
    const restoredDto = RepresentationApiMapper.toDto(representation);

    // Assert
    expect(representation).not.toHaveProperty("sourceFile");
    expect(restoredDto).not.toHaveProperty("sourceFile");
  });

  it.each(["", " ", "\t", "\r\n"])(
    "rejects blank filenames at the wire boundary: %j",
    (sourceFile) => {
      // Arrange
      const dto = { ...structuredClone(sharedRepresentation), sourceFile };

      // Act
      const parsed = RepresentationApiDtoSchema.safeParse(dto);

      // Assert
      expect(parsed.success).toBe(false);
    },
  );

  it.each(["", " ", "\t", "\r\n"])("rejects blank filenames in the domain: %j", (sourceFile) => {
    // Arrange
    const representation = RepresentationApiMapper.toDomain({
      ...structuredClone(sharedRepresentation),
      sourceFile,
    });

    // Act
    const validation = checkCompilationTrace({
      optimizationSteps: [],
      representations: [representation],
      relations: [],
    });

    // Assert
    expect(validation.isValid).toBe(false);
    expect(validation.errors).not.toHaveLength(0);
  });

  it("preserves nonblank filenames without trimming", () => {
    // Arrange
    const sourceFile = " Main.jack ";
    const dto = { ...sharedRepresentation, sourceFile };

    // Act
    const parsed = RepresentationApiDtoSchema.parse(dto);

    // Assert
    expect(parsed.sourceFile).toBe(sourceFile);
  });

  it("rejects explicit null filenames", () => {
    // Arrange
    const dto = { ...sharedRepresentation, sourceFile: null };

    // Act
    const parsed = RepresentationApiDtoSchema.safeParse(dto);

    // Assert
    expect(parsed.success).toBe(false);
  });
});
