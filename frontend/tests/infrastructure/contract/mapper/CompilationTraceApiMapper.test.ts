import { describe, expect, it } from "vitest";
import { demoTrace } from "../../../../src/infrastructure/demo/demoTrace";
import { demoTraceFull } from "../../../../src/infrastructure/demo/demoTraceFull";
import { CompilationTraceApiMapper } from "../../../../src/infrastructure/contract/mapper/CompilationTraceApiMapper";
import { RelationApiMapper } from "../../../../src/infrastructure/contract/mapper/RelationApiMapper";
import { FragmentApiMapper } from "../../../../src/infrastructure/contract/mapper/FragmentApiMapper";
import { RepresentationContentApiMapper } from "../../../../src/infrastructure/contract/mapper/RepresentationContentApiMapper";
import { RelationType } from "../../../../src/domain/model/relation/RelationType";
import { JackFragmentType } from "../../../../src/domain/model/fragment/JackFragmentType";
import type { TextContent } from "../../../../src/domain/model/representation/content/TextContent";
import type { TreeContent } from "../../../../src/domain/model/representation/content/TreeContent";

describe("CompilationTraceApiMapper & Sub-Mappers", () => {
  describe("CompilationTraceApiMapper", () => {
    it.each([
      ["text representations", demoTrace],
      ["tree representations and origins", demoTraceFull],
    ])("preserves every field when mapping %s to DTOs and back", (_, exampleTrace) => {
      // Arrange
      const sourceTrace = structuredClone(exampleTrace);

      // Act
      const dto = CompilationTraceApiMapper.toApiDto(sourceTrace);
      const restoredTrace = CompilationTraceApiMapper.toDomain(dto);

      // Assert
      expect(sourceTrace).toEqual(exampleTrace);
      expect(restoredTrace).toEqual(exampleTrace);
    });
  });

  describe("RelationApiMapper", () => {
    it("converts Set to Array in toApiDto and Array to Set in toDomain", () => {
      // Arrange
      const relation = {
        id: "REL_1",
        type: RelationType.MAPS_TO,
        sources: new Set(["SRC_A", "SRC_B"]),
        targets: new Set(["TGT_A"]),
      };

      // Act
      const dto = RelationApiMapper.toApiDto(relation);
      const restoredDomain = RelationApiMapper.toDomain(dto);

      // Assert
      expect(dto.sources).toEqual(["SRC_A", "SRC_B"]);
      expect(dto.targets).toEqual(["TGT_A"]);
      expect(restoredDomain.sources).toEqual(new Set(["SRC_A", "SRC_B"]));
      expect(restoredDomain.targets).toEqual(new Set(["TGT_A"]));
    });
  });

  describe("FragmentApiMapper", () => {
    it("maps Fragment domain model to DTO and back", () => {
      // Arrange
      const fragment = {
        id: "FRAG_1",
        type: JackFragmentType.LET_STATEMENT,
      };

      // Act
      const dto = FragmentApiMapper.toApiDto(fragment);
      const domain = FragmentApiMapper.toDomain(dto);

      // Assert
      expect(dto).toEqual({ id: "FRAG_1", type: "LET_STATEMENT" });
      expect(domain).toEqual(fragment);
    });
  });

  describe("RepresentationContentApiMapper", () => {
    it("maps TextContent to DTO and back preserving ranges and mappings", () => {
      // Arrange
      const textContent: TextContent = {
        text: "let a = 1;",
        syntax: "pascal",
        lineNumberMappings: [],
        fragmentTextMappings: [
          {
            fragmentId: "F_LET",
            ranges: [{ startOffset: 0, endOffset: 9 }],
          },
        ],
      };

      // Act
      const dto = RepresentationContentApiMapper.toApiDto(textContent);
      const domain = RepresentationContentApiMapper.toDomain(dto);

      // Assert
      expect(dto).toEqual(textContent);
      expect(domain).toEqual(textContent);
    });

    it("maps recursive TreeContent to DTO and back preserving nested nodes", () => {
      // Arrange
      const treeContent: TreeContent = {
        roots: [
          {
            fragmentId: "NODE_ROOT",
            label: "ClassDec",
            children: [
              {
                fragmentId: "NODE_CHILD_1",
                label: "SubroutineDec",
                children: [],
              },
            ],
          },
        ],
      };

      // Act
      const dto = RepresentationContentApiMapper.toApiDto(treeContent);
      const domain = RepresentationContentApiMapper.toDomain(dto);

      // Assert
      expect(dto).toEqual(treeContent);
      expect(domain).toEqual(treeContent);
    });
  });
});
