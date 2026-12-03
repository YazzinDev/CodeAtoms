import { captureThrownError } from "../../support/captureThrownError";
import { describe, expect, it } from "vitest";
import {
  CompilationTraceApiDtoSchema,
  FragmentApiDtoSchema,
  RelationApiDtoSchema,
  RepresentationApiDtoSchema,
  TextContentApiDtoSchema,
  TreeContentApiDtoSchema,
} from "../../../../src/infrastructure/contract/dto";

describe("Infrastructure DTO Zod Schemas", () => {
  describe("FragmentApiDtoSchema", () => {
    it("accepts a fragment ID with the LET_STATEMENT type", () => {
      // Arrange
      const valid = { id: "F1", type: "LET_STATEMENT" };

      // Act
      const parseDto = FragmentApiDtoSchema.parse(valid);

      // Assert
      expect(parseDto).toEqual(valid);
    });

    it("accepts a producer-defined fragment type", () => {
      // Arrange
      const fragment = { id: "F1", type: "CUSTOM_COMPILER_NODE" };

      // Act
      const parsedFragment = FragmentApiDtoSchema.parse(fragment);

      // Assert
      expect(parsedFragment).toEqual(fragment);
    });

    it.each(["", " ", "\t\n"])("rejects a blank fragment type", (fragmentType: string) => {
      // Arrange
      const fragment = { id: "F1", type: fragmentType };

      // Act
      const parsingResult = FragmentApiDtoSchema.safeParse(fragment);

      // Assert
      expect(parsingResult.success).toBe(false);
    });
  });

  describe("RepresentationContentApiDtoSchema", () => {
    it("validates text content with inclusive offsets", () => {
      // Arrange
      const valid = {
        text: "x = 10",
        lineNumberMappings: [],
        fragmentTextMappings: [
          {
            fragmentId: "F1",
            ranges: [{ startOffset: 0, endOffset: 5 }],
          },
        ],
      };

      // Act
      const parseDto = TextContentApiDtoSchema.parse(valid);

      // Assert
      expect(parseDto).toEqual(valid);
    });

    it("rejects negative text offsets", () => {
      // Arrange
      const invalidNegative = {
        text: "x = 10",
        lineNumberMappings: [],
        fragmentTextMappings: [
          {
            fragmentId: "F1",
            ranges: [{ startOffset: -1, endOffset: 5 }],
          },
        ],
      };

      // Act
      const parsingError = captureThrownError(() => TextContentApiDtoSchema.parse(invalidNegative));

      // Assert
      expect(parsingError).toBeInstanceOf(Error);
    });

    it("accepts nested tree nodes with fragment IDs and labels", () => {
      // Arrange
      const valid = {
        root: {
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
      };

      // Act
      const parseDto = TreeContentApiDtoSchema.parse(valid);

      // Assert
      expect(parseDto).toEqual(valid);
    });

    it("requires a root node object", () => {
      const root = { fragmentId: "R1", label: "Root", children: [] };

      expect(TreeContentApiDtoSchema.safeParse({}).success).toBe(false);
      expect(TreeContentApiDtoSchema.safeParse({ root: [root] }).success).toBe(false);
      expect(TreeContentApiDtoSchema.safeParse({ roots: [root] }).success).toBe(false);
    });
  });

  describe("RelationApiDtoSchema", () => {
    it("validates a relation with arrays for sources and targets", () => {
      // Arrange
      const valid = {
        id: "REL_1",
        type: "MAPS_TO",
        sources: ["SRC_1"],
        targets: ["TGT_1", "TGT_2"],
      };

      // Act
      const parseDto = RelationApiDtoSchema.parse(valid);

      // Assert
      expect(parseDto).toEqual(valid);
    });

    it("rejects a relation type outside the API enum", () => {
      // Arrange
      const invalid = {
        id: "REL_1",
        type: "UNKNOWN_RELATION",
        sources: ["SRC_1"],
        targets: ["TGT_1"],
      };

      // Act
      const parsingError = captureThrownError(() => RelationApiDtoSchema.parse(invalid));

      // Assert
      expect(parsingError).toBeInstanceOf(Error);
    });
  });

  describe("RepresentationApiDtoSchema", () => {
    it("validates a complete representation DTO", () => {
      // Arrange
      const valid = {
        sources: [],
        id: "REP_1",
        displayName: "JACK",
        content: {
          text: "let x = 1;",
          lineNumberMappings: [],
          fragmentTextMappings: [],
        },
        fragments: [{ id: "F1", type: "LET_STATEMENT" }],
      };

      // Act
      const parseDto = RepresentationApiDtoSchema.parse(valid);

      // Assert
      expect(parseDto).toEqual(valid);
    });
  });

  describe("CompilationTraceApiDtoSchema", () => {
    it.each([
      {
        missingCollections: "representations, relations and optimizationSteps",
        payload: {},
        expectedMissingFields: ["representations", "relations", "optimizationSteps"],
      },
      {
        missingCollections: "representations",
        payload: { relations: [], optimizationSteps: [] },
        expectedMissingFields: ["representations"],
      },
      {
        missingCollections: "relations",
        payload: { representations: [], optimizationSteps: [] },
        expectedMissingFields: ["relations"],
      },
      {
        missingCollections: "optimizationSteps",
        payload: { representations: [], relations: [] },
        expectedMissingFields: ["optimizationSteps"],
      },
    ])("rejects a trace without $missingCollections", ({ payload, expectedMissingFields }) => {
      // Arrange
      const invalidTrace = payload;

      // Act
      const parsingResult = CompilationTraceApiDtoSchema.safeParse(invalidTrace);

      // Assert
      expect(parsingResult.success).toBe(false);
      expect(parsingResult.error?.issues.map((issue) => issue.path[0]).sort()).toEqual(
        [...expectedMissingFields].sort(),
      );
    });
  });
});
