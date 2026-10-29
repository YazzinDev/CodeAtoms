import { describe, expect, it } from "vitest";
import { FragmentType } from "../../src/domain/model/fragment/FragmentType";
import { RelationType } from "../../src/domain/model/relation/RelationType";
import type { TextContent } from "../../src/domain/model/representation/content/TextContent";
import { Stage } from "../../src/domain/model/representation/Stage";
import { buildGraphIndices } from "../../src/domain/services/GraphIndexBuilder";
import { traverseRepresentationsBreadthFirst } from "../../src/domain/services/GraphTraversal";
import { demoTrace } from "../../src/infrastructure/demo/demoTrace";

const indices = buildGraphIndices(demoTrace);
function textAt(stage: Stage): TextContent {
  const content = demoTrace.representations.find((rep) => rep.stage === stage)!.content;
  if (!("text" in content)) {
    throw new Error(`Expected text at ${stage}`);
  }
  return content;
}

describe("array assignment demoTrace", () => {
  it("has five stages, unique IDs, valid relations and inclusive ranges", () => {
    expect(demoTrace.representations.map((rep) => rep.stage)).toEqual([
      Stage.JACK,
      Stage.AST,
      Stage.VM,
      Stage.HACK,
      Stage.BINARY,
    ]);
    const fragments = demoTrace.representations.flatMap((rep) => rep.fragments);
    expect(new Set(fragments.map((fragment) => fragment.id)).size).toBe(fragments.length);
    expect(new Set(demoTrace.relations.map((rel) => rel.id)).size).toBe(demoTrace.relations.length);
    const parents = new Set<string>();
    for (const rel of demoTrace.relations) {
      for (const source of rel.sources) {
        const sourceRep = indices.representationByFragmentId.get(source)!;
        expect(sourceRep).toBeDefined();
        for (const target of rel.targets) {
          const targetRep = indices.representationByFragmentId.get(target)!;
          expect(targetRep).toBeDefined();
          if (rel.type === RelationType.CONTAINS) {
            expect(targetRep).toBe(sourceRep);
            expect(parents.has(target)).toBe(false);
            parents.add(target);
          } else {
            expect(targetRep.sequenceNumber).toBeGreaterThan(sourceRep.sequenceNumber);
          }
        }
      }
    }
    for (const rep of demoTrace.representations) {
      if (!("text" in rep.content)) {
        continue;
      }
      const content = rep.content;
      expect(new Set(content.fragmentMappings.map((mapping) => mapping.fragmentId))).toEqual(
        new Set(rep.fragments.map((fragment) => fragment.id)),
      );
      const mappings = new Map(
        content.fragmentMappings.map((mapping) => [mapping.fragmentId, mapping.ranges]),
      );
      for (const mapping of content.fragmentMappings) {
        for (const range of mapping.ranges) {
          expect(range.startOffset).toBeGreaterThanOrEqual(0);
          expect(range.endOffset).toBeGreaterThanOrEqual(range.startOffset);
          expect(range.endOffset).toBeLessThan(content.text.length);
          const parent = indices.parentByFragmentId.get(mapping.fragmentId);
          if (parent) {
            expect(
              mappings
                .get(parent)!
                .some(
                  (parentRange) =>
                    parentRange.startOffset <= range.startOffset &&
                    parentRange.endOffset >= range.endOffset,
                ),
            ).toBe(true);
          }
        }
      }
      for (const fragment of rep.fragments.filter(
        (f) => f.type === FragmentType.BINARY_INSTRUCTION,
      )) {
        const word = mappings.get(fragment.id)![0];
        const fields = indices.childrenByFragmentId
          .get(fragment.id)!
          .map((id) => mappings.get(id)![0])
          .sort((a, b) => a.startOffset - b.startOffset);
        let next = word.startOffset;
        for (const field of fields) {
          expect(field.startOffset).toBe(next);
          next = field.endOffset + 1;
        }
        expect(next).toBe(word.endOffset + 1);
      }
    }
  });

  it("preserves direct and contextual provenance through binary", () => {
    for (const part of ["LET", "TARGET", "INDEX", "VALUE"]) {
      expect(
        traverseRepresentationsBreadthFirst(`J_${part}`, indices).fragments.has(`B_${part}`),
      ).toBe(true);
      expect(
        traverseRepresentationsBreadthFirst(`B_${part}`, indices).fragments.has(`J_${part}`),
      ).toBe(true);
    }
    const address = traverseRepresentationsBreadthFirst("B_10_ADDRESS", indices);
    expect(address.fragments.has("H_10_ADDRESS")).toBe(true);
    expect(address.contextualFragments.has("J_INDEX")).toBe(true);
    for (const stage of [Stage.HACK, Stage.BINARY]) {
      const content = textAt(stage);
      const target = content.fragmentMappings.find((mapping) =>
        mapping.fragmentId.endsWith("_TARGET"),
      )!;
      const value = content.fragmentMappings.find((mapping) =>
        mapping.fragmentId.endsWith("_VALUE"),
      )!.ranges[0];
      expect(
        target.ranges.every(
          (range) => range.endOffset < value.startOffset || range.startOffset > value.endOffset,
        ),
      ).toBe(true);
    }
  });

  it.each([0, 3, 11])(
    "encodes and executes a[%i] = 5 without changing the local variables",
    (index) => {
      const assembly = textAt(Stage.HACK).text.split("\n");
      const words = textAt(Stage.BINARY).text.split("\n");
      expect(words).toHaveLength(assembly.length);
      const symbols: Record<string, number> = {
        SP: 0,
        LCL: 1,
        THAT: 4,
        R13: 13,
      };
      const comps: Record<string, string> = {
        A: "0110000",
        M: "1110000",
        D: "0001100",
        "D+M": "1000010",
        "M+1": "1110111",
        "M-1": "1110010",
        "A-1": "0110010",
      };
      const ram = new Uint16Array(32768);
      ram[0] = 256;
      ram[1] = 300;
      ram[300] = 1000;
      ram[301] = index;
      ram.fill(99, 1000, 1013);
      let a = 0;
      let d = 0;
      for (let i = 0; i < words.length; i++) {
        expect(words[i]).toMatch(/^[01]{16}$/);
        const line = assembly[i];
        const instruction = Number.parseInt(words[i], 2);
        if (line.startsWith("@")) {
          const address = symbols[line.slice(1)] ?? Number(line.slice(1));
          expect(words[i]).toBe(address.toString(2).padStart(16, "0"));
          a = instruction;
          continue;
        }
        const [dest, comp] = line.split("=");
        const destBits =
          (dest.includes("A") ? 4 : 0) |
          (dest.includes("D") ? 2 : 0) |
          (dest.includes("M") ? 1 : 0);
        expect(words[i]).toBe(`111${comps[comp]}${destBits.toString(2).padStart(3, "0")}000`);
        // Execute ALU bits independently because simultaneous destinations use the old A.
        const oldAddress = a & 0x7fff;
        let x = d;
        let y = instruction & 0x1000 ? ram[oldAddress] : a;
        if (instruction & 0x0800) {
          x = 0;
        }
        if (instruction & 0x0400) {
          x = ~x;
        }
        if (instruction & 0x0200) {
          y = 0;
        }
        if (instruction & 0x0100) {
          y = ~y;
        }
        let result = instruction & 0x0080 ? x + y : x & y;
        if (instruction & 0x0040) {
          result = ~result;
        }
        result &= 0xffff;
        if (instruction & 0x0008) {
          ram[oldAddress] = result;
        }
        if (instruction & 0x0010) {
          d = result;
        }
        if (instruction & 0x0020) {
          a = result;
        }
      }
      expect(ram[1000 + index]).toBe(5);
      expect(Array.from(ram.slice(1000, 1013))).toEqual(
        Array.from({ length: 13 }, (_, position) => (position === index ? 5 : 99)),
      );
      expect(ram[0]).toBe(256);
      expect(ram[1]).toBe(300);
      expect(ram[300]).toBe(1000);
      expect(ram[301]).toBe(index);
      expect(ram[4]).toBe(1000 + index);
    },
  );
});
