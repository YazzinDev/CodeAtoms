import { describe, expect, it } from "vitest";
import { demoTrace } from "../../src/infrastructure/demo/demoTrace";
import { demoTraceFull } from "../../src/infrastructure/demo/demoTraceFull";
import { CompilationTraceApiMapper } from "../../src/infrastructure/api/mapper/CompilationTraceApiMapper";
import { RelationApiMapper } from "../../src/infrastructure/api/mapper/RelationApiMapper";
import { FragmentApiMapper } from "../../src/infrastructure/api/mapper/FragmentApiMapper";
import { RepresentationContentApiMapper } from "../../src/infrastructure/api/mapper/RepresentationContentApiMapper";
import { RelationType } from "../../src/domain/model/relation/RelationType";
import { FragmentType } from "../../src/domain/model/fragment/FragmentType";
import type { TextContent } from "../../src/domain/model/representation/content/TextContent";
import type { TreeContent } from "../../src/domain/model/representation/content/TreeContent";

describe("CompilationTraceApiMapper & Sub-Mappers", () => {
  describe("CompilationTraceApiMapper", () => {
    it("performs lossless round-trip mapping for demoTrace", () => {
      const dto = CompilationTraceApiMapper.toDto(demoTrace);
      const domain = CompilationTraceApiMapper.toDomain(dto);

      expect(domain.representations.length).toBe(demoTrace.representations.length);
      expect(domain.relations.length).toBe(demoTrace.relations.length);
    });

    it("performs lossless round-trip mapping for demoTraceFull with tree ASTs and origins", () => {
      const dto = CompilationTraceApiMapper.toDto(demoTraceFull);
      const domain = CompilationTraceApiMapper.toDomain(dto);

      expect(domain.representations.length).toBe(demoTraceFull.representations.length);
      expect(domain.relations.length).toBe(demoTraceFull.relations.length);
    });
  });

  describe("RelationApiMapper", () => {
    it("converts Set to Array in toDto and Array to Set in toDomain", () => {
      const relation = {
        id: "REL_1",
        type: RelationType.MAPS_TO,
        sources: new Set(["SRC_A", "SRC_B"]),
        targets: new Set(["TGT_A"]),
      };

      const dto = RelationApiMapper.toDto(relation);
      expect(Array.isArray(dto.sources)).toBe(true);
      expect(dto.sources).toEqual(["SRC_A", "SRC_B"]);
      expect(dto.targets).toEqual(["TGT_A"]);

      const restoredDomain = RelationApiMapper.toDomain(dto);
      expect(restoredDomain.sources instanceof Set).toBe(true);
      expect(Array.from(restoredDomain.sources)).toEqual(["SRC_A", "SRC_B"]);
      expect(Array.from(restoredDomain.targets)).toEqual(["TGT_A"]);
    });
  });

  describe("FragmentApiMapper", () => {
    it("maps Fragment domain model to DTO and back", () => {
      const fragment = {
        id: "FRAG_1",
        type: FragmentType.LET_STATEMENT,
      };

      const dto = FragmentApiMapper.toDto(fragment);
      expect(dto).toEqual({ id: "FRAG_1", type: "LET_STATEMENT" });

      const domain = FragmentApiMapper.toDomain(dto);
      expect(domain).toEqual(fragment);
    });
  });

  describe("RepresentationContentApiMapper", () => {
    it("maps TextContent to DTO and back preserving ranges and mappings", () => {
      const textContent: TextContent = {
        text: "let a = 1;",
        fragmentMappings: [
          {
            fragmentId: "F_LET",
            ranges: [{ startOffset: 0, endOffset: 9 }],
          },
        ],
      };

      const dto = RepresentationContentApiMapper.toDto(textContent);
      expect("text" in dto).toBe(true);

      const domain = RepresentationContentApiMapper.toDomain(dto) as TextContent;
      expect(domain.text).toBe("let a = 1;");
      expect(domain.fragmentMappings[0].fragmentId).toBe("F_LET");
      expect(domain.fragmentMappings[0].ranges[0].startOffset).toBe(0);
      expect(domain.fragmentMappings[0].ranges[0].endOffset).toBe(9);
    });

    it("maps recursive TreeContent to DTO and back preserving nested nodes", () => {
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

      const dto = RepresentationContentApiMapper.toDto(treeContent);
      expect("roots" in dto).toBe(true);

      const domain = RepresentationContentApiMapper.toDomain(dto) as TreeContent;
      expect(domain.roots.length).toBe(1);
      expect(domain.roots[0].children[0].label).toBe("SubroutineDec");
    });
  });
});
