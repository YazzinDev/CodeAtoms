import { describe, expect, it } from "vitest";
import {
  CompilationTraceApiDtoSchema,
  FragmentApiDtoSchema,
  RelationApiDtoSchema,
  RepresentationApiDtoSchema,
  TextContentApiDtoSchema,
  TreeContentApiDtoSchema,
} from "../../src/infrastructure/api/dto";

describe("Infrastructure DTO Zod Schemas", () => {
  describe("FragmentApiDtoSchema", () => {
    it("validates valid fragment with known FragmentType", () => {
      const valid = { id: "F1", type: "LET_STATEMENT" };
      expect(FragmentApiDtoSchema.parse(valid)).toEqual(valid);
    });

    it("rejects invalid FragmentType", () => {
      const invalid = { id: "F1", type: "NON_EXISTENT_TYPE" };
      expect(() => FragmentApiDtoSchema.parse(invalid)).toThrow();
    });
  });

  describe("RepresentationContentApiDtoSchema", () => {
    it("validates TextContent and enforces non-negative offsets", () => {
      const valid = {
        text: "x = 10",
        fragmentMappings: [
          {
            fragmentId: "F1",
            ranges: [{ startOffset: 0, endOffset: 5 }],
          },
        ],
      };
      expect(TextContentApiDtoSchema.parse(valid)).toEqual(valid);

      const invalidNegative = {
        text: "x = 10",
        fragmentMappings: [
          {
            fragmentId: "F1",
            ranges: [{ startOffset: -1, endOffset: 5 }],
          },
        ],
      };
      expect(() => TextContentApiDtoSchema.parse(invalidNegative)).toThrow();
    });

    it("validates recursive TreeContent", () => {
      const valid = {
        roots: [
          {
            fragmentId: "R1",
            label: "Root",
            children: [
              {
                fragmentId: "C1",
                label: "Child",
                children: [],
              },
            ],
          },
        ],
      };
      expect(TreeContentApiDtoSchema.parse(valid)).toEqual(valid);
    });
  });

  describe("RelationApiDtoSchema", () => {
    it("validates a relation with arrays for sources and targets", () => {
      const valid = {
        id: "REL_1",
        type: "MAPS_TO",
        sources: ["SRC_1"],
        targets: ["TGT_1", "TGT_2"],
      };
      expect(RelationApiDtoSchema.parse(valid)).toEqual(valid);
    });

    it("rejects invalid RelationType", () => {
      const invalid = {
        id: "REL_1",
        type: "UNKNOWN_RELATION",
        sources: ["SRC_1"],
        targets: ["TGT_1"],
      };
      expect(() => RelationApiDtoSchema.parse(invalid)).toThrow();
    });
  });

  describe("RepresentationApiDtoSchema", () => {
    it("validates a complete representation DTO", () => {
      const valid = {
        id: "REP_1",
        stage: "JACK",
        sequenceNumber: 0,
        content: {
          text: "let x = 1;",
          fragmentMappings: [],
        },
        fragments: [{ id: "F1", type: "LET_STATEMENT" }],
      };
      expect(RepresentationApiDtoSchema.parse(valid)).toEqual(valid);
    });
  });

  describe("CompilationTraceApiDtoSchema", () => {
    it("rejects payloads missing representations or relations", () => {
      expect(() => CompilationTraceApiDtoSchema.parse({})).toThrow();
      expect(() => CompilationTraceApiDtoSchema.parse({ representations: [] })).toThrow();
      expect(() => CompilationTraceApiDtoSchema.parse({ relations: [] })).toThrow();
    });
  });
});
