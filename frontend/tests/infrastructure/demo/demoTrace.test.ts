import { getStageTextContent } from "../support/traceText";
import { describe, expect, it } from "vitest";
import { JackStage } from "../../../src/domain/model/representation/JackStage";
import { buildGraphIndices } from "../../../src/domain/services/GraphIndexBuilder";
import { traverseRepresentationsBreadthFirst } from "../../../src/domain/services/GraphTraversal";
import { demoTrace } from "../../../src/infrastructure/demo/demoTrace";

import { checkCompilationTrace } from "../../../src/domain/services/TraceValidator";
import {
  expectMappedTextFragments,
  expectBinaryFieldsPartitionWords,
} from "../support/demoTraceAssertions";
import { executeStraightLineHack, expectMatchingHackEncoding } from "../support/straightLineHack";

const STACK_BASE = 256;
const LOCAL_BASE = 300;
const ARRAY_BASE = 1000;
const ARRAY_LENGTH = 13;
const UNCHANGED_ELEMENT = 99;

describe("array assignment demoTrace", () => {
  it("provides a valid five-stage trace with inclusive ranges and complete binary fields", () => {
    // Arrange
    const trace = structuredClone(demoTrace);

    // Act
    const validation = checkCompilationTrace(trace);

    // Assert
    expect(validation).toMatchObject({ isValid: true, errors: [] });
    expect(trace.representations.map((representation) => representation.stage)).toEqual([
      JackStage.JACK,
      JackStage.AST,
      JackStage.VM,
      JackStage.HACK,
      JackStage.BINARY,
    ]);
    expectMappedTextFragments(trace);
    expectBinaryFieldsPartitionWords(trace);
  });

  it.each(["LET", "TARGET", "INDEX", "VALUE"])(
    "preserves bidirectional provenance for %s",
    (part) => {
      // Arrange
      const indices = buildGraphIndices(structuredClone(demoTrace));

      // Act
      const fromSource = traverseRepresentationsBreadthFirst(`J_${part}`, indices);
      const fromBinary = traverseRepresentationsBreadthFirst(`B_${part}`, indices);

      // Assert
      expect(fromSource.fragments).toContain(`B_${part}`);
      expect(fromBinary.fragments).toContain(`J_${part}`);
    },
  );

  it("keeps an address directly linked to Hack and contextually linked to its JACK index", () => {
    // Arrange
    const indices = buildGraphIndices(structuredClone(demoTrace));

    // Act
    const address = traverseRepresentationsBreadthFirst("B_10_ADDRESS", indices);

    // Assert
    expect(address.fragments).toContain("H_10_ADDRESS");
    expect(address.contextualFragments).toContain("J_INDEX");
  });

  it.each([JackStage.HACK, JackStage.BINARY])(
    "keeps assignment target and value ranges separate in %s",
    (stage) => {
      // Arrange
      const trace = structuredClone(demoTrace);

      // Act
      const content = getStageTextContent(trace, stage);
      const target = content.fragmentTextMappings.find((mapping) =>
        mapping.fragmentId.endsWith("_TARGET"),
      )!;
      const value = content.fragmentTextMappings.find((mapping) =>
        mapping.fragmentId.endsWith("_VALUE"),
      )!.ranges[0];

      // Assert
      expect(
        target.ranges.filter(
          (range) => range.endOffset >= value.startOffset && range.startOffset <= value.endOffset,
        ),
      ).toEqual([]);
    },
  );

  it("encodes the assignment's Hack instructions according to the instruction table", () => {
    // Arrange
    const trace = structuredClone(demoTrace);

    // Act
    const assembly = getStageTextContent(trace, JackStage.HACK).text.split("\n");
    const words = getStageTextContent(trace, JackStage.BINARY).text.split("\n");

    // Assert
    expectMatchingHackEncoding(assembly, words);
  });

  it.each([0, 3, 11])("executes a[%i] = 5 without changing other elements or locals", (index) => {
    // Arrange
    const words = getStageTextContent(structuredClone(demoTrace), JackStage.BINARY).text.split(
      "\n",
    );
    const ram = new Uint16Array(32768);
    ram[0] = STACK_BASE;
    ram[1] = LOCAL_BASE;
    ram[LOCAL_BASE] = ARRAY_BASE;
    ram[LOCAL_BASE + 1] = index;
    ram.fill(UNCHANGED_ELEMENT, ARRAY_BASE, ARRAY_BASE + ARRAY_LENGTH);
    const expectedElements = Array<number>(ARRAY_LENGTH).fill(UNCHANGED_ELEMENT);
    expectedElements[index] = 5;

    // Act
    executeStraightLineHack(words, ram);

    // Assert
    expect(Array.from(ram.slice(ARRAY_BASE, ARRAY_BASE + ARRAY_LENGTH))).toEqual(expectedElements);
    expect(ram[0]).toBe(STACK_BASE);
    expect(ram[1]).toBe(LOCAL_BASE);
    expect(ram[LOCAL_BASE]).toBe(ARRAY_BASE);
    expect(ram[LOCAL_BASE + 1]).toBe(index);
    expect(ram[4]).toBe(ARRAY_BASE + index);
  });
});
