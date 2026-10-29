import { describe, expect, it } from "vitest";
import { FragmentType } from "../../src/domain/model/fragment/FragmentType";
import { RelationType } from "../../src/domain/model/relation/RelationType";
import type { TextContent } from "../../src/domain/model/representation/content/TextContent";
import type { TreeNode } from "../../src/domain/model/representation/content/TreeNode";
import { Stage } from "../../src/domain/model/representation/Stage";
import { buildGraphIndices } from "../../src/domain/services/GraphIndexBuilder";
import { traverseRepresentationsBreadthFirst } from "../../src/domain/services/GraphTraversal";
import { demoTraceFull } from "../../src/infrastructure/demo/demoTraceFull";

const indices = buildGraphIndices(demoTraceFull);

function textAt(stage: Stage): TextContent {
  const content = demoTraceFull.representations.find((rep) => rep.stage === stage)!.content;
  if (!("text" in content)) {
    throw new Error(`Expected text at ${stage}`);
  }
  return content;
}

describe("demoTraceFull", () => {
  it("includes all seven stages and synchronized optimization views", () => {
    expect(demoTraceFull.representations.map((rep) => [rep.stage, rep.sequenceNumber])).toEqual([
      [Stage.JACK, 0],
      [Stage.AST, 0],
      [Stage.OPTIMIZED_AST, 1],
      [Stage.OPTIMIZED_JACK, 1],
      [Stage.VM, 2],
      [Stage.HACK, 3],
      [Stage.BINARY, 4],
    ]);
    expect(textAt(Stage.OPTIMIZED_JACK).text).toBe("let x = 5;");
    expect(textAt(Stage.VM).text).toBe("push constant 5\npop local 0");
  });

  it("has unique IDs, valid endpoints and local immediate containment", () => {
    const fragments = demoTraceFull.representations.flatMap((rep) => rep.fragments);
    expect(new Set(fragments.map((fragment) => fragment.id)).size).toBe(fragments.length);
    expect(new Set(demoTraceFull.relations.map((rel) => rel.id)).size).toBe(
      demoTraceFull.relations.length,
    );
    const parents = new Set<string>();
    for (const rel of demoTraceFull.relations) {
      expect(rel.sources.size).toBe(1);
      expect(rel.targets.size).toBeGreaterThan(0);
      const source = [...rel.sources][0];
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
          expect(targetRep).not.toBe(sourceRep);
          expect(targetRep.sequenceNumber).toBeGreaterThanOrEqual(sourceRep.sequenceNumber);
        }
      }
    }
    for (const rep of demoTraceFull.representations) {
      if (!("roots" in rep.content)) {
        continue;
      }
      function checkTree(tree: TreeNode): void {
        expect(indices.fragmentById.has(tree.fragmentId)).toBe(true);
        expect(indices.childrenByFragmentId.get(tree.fragmentId) ?? []).toEqual(
          tree.children.map((child) => child.fragmentId),
        );
        tree.children.forEach(checkTree);
      }
      rep.content.roots.forEach(checkTree);
    }
  });

  it("uses valid inclusive text ranges and partitions every binary word into fields", () => {
    for (const rep of demoTraceFull.representations) {
      if (!("text" in rep.content)) {
        continue;
      }
      const content = rep.content;
      expect(new Set(content.fragmentMappings.map((mapping) => mapping.fragmentId))).toEqual(
        new Set(rep.fragments.map((fragment) => fragment.id)),
      );
      const rangeById = new Map(
        content.fragmentMappings.map((mapping) => [mapping.fragmentId, mapping.ranges[0]]),
      );
      for (const mapping of content.fragmentMappings) {
        expect(indices.representationByFragmentId.get(mapping.fragmentId)).toBe(rep);
        for (const range of mapping.ranges) {
          expect(range.startOffset).toBeGreaterThanOrEqual(0);
          expect(range.endOffset).toBeGreaterThanOrEqual(range.startOffset);
          expect(range.endOffset).toBeLessThan(content.text.length);
        }
        const parent = indices.parentByFragmentId.get(mapping.fragmentId);
        if (parent) {
          const parentRange = rangeById.get(parent)!;
          expect(mapping.ranges[0].startOffset).toBeGreaterThanOrEqual(parentRange.startOffset);
          expect(mapping.ranges[0].endOffset).toBeLessThanOrEqual(parentRange.endOffset);
        }
      }
      for (const fragment of rep.fragments.filter(
        (f) => f.type === FragmentType.BINARY_INSTRUCTION,
      )) {
        const wordRange = rangeById.get(fragment.id)!;
        const fields = indices.childrenByFragmentId
          .get(fragment.id)!
          .map((id) => rangeById.get(id)!)
          .sort((a, b) => a.startOffset - b.startOffset);
        let nextOffset = wordRange.startOffset;
        for (const field of fields) {
          expect(field.startOffset).toBe(nextOffset);
          nextOffset = field.endOffset + 1;
        }
        expect(nextOffset).toBe(wordRange.endOffset + 1);
        expect(content.text.slice(wordRange.startOffset, wordRange.endOffset + 1)).toMatch(
          /^[01]{16}$/,
        );
      }
    }
  });

  it("preserves direct and contextual provenance from Jack through binary", () => {
    const expression = traverseRepresentationsBreadthFirst("J_EXPRESSION", indices);
    expect(expression.fragments).toEqual(
      new Set([
        "J_EXPRESSION",
        "A_EXPRESSION",
        "O_VALUE",
        "OJ_VALUE",
        "V_VALUE",
        "H_VALUE",
        "B_VALUE",
      ]),
    );
    const operand = traverseRepresentationsBreadthFirst("J_LEFT", indices);
    expect(operand.fragments).toEqual(new Set(["J_LEFT", "A_LEFT"]));
    expect(operand.contextualFragments.has("B_VALUE")).toBe(true);
    expect(traverseRepresentationsBreadthFirst("J_TARGET", indices).fragments.has("B_TARGET")).toBe(
      true,
    );
    expect(
      traverseRepresentationsBreadthFirst("B_14_DEST", indices).fragments.has("H_14_DEST"),
    ).toBe(true);
    expect(
      traverseRepresentationsBreadthFirst("B_14_DEST", indices).contextualFragments.has("J_TARGET"),
    ).toBe(true);
    const optimizations = demoTraceFull.relations.filter(
      (rel) => rel.type === RelationType.OPTIMIZED_TO,
    );
    expect(optimizations).toHaveLength(1);
    expect(optimizations[0].sources).toEqual(new Set(["A_EXPRESSION"]));
    expect(optimizations[0].targets).toEqual(new Set(["O_VALUE"]));
  });

  it("encodes every Hack instruction correctly and stores 5 in local 0", () => {
    const assembly = textAt(Stage.HACK).text.split("\n");
    const words = textAt(Stage.BINARY).text.split("\n");
    expect(words).toHaveLength(assembly.length);
    const symbols: Record<string, number> = { SP: 0, LCL: 1, R13: 13 };
    const compBits: Record<string, string> = {
      A: "0110000",
      M: "1110000",
      D: "0001100",
      "M+1": "1110111",
      "M-1": "1110010",
      "D+M": "1000010",
    };
    const ram = new Uint16Array(32768);
    ram[0] = 256;
    ram[1] = 300;
    let a = 0;
    let d = 0;
    for (let i = 0; i < words.length; i++) {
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
        (dest.includes("A") ? 4 : 0) | (dest.includes("D") ? 2 : 0) | (dest.includes("M") ? 1 : 0);
      expect(words[i]).toBe(`111${compBits[comp]}${destBits.toString(2).padStart(3, "0")}000`);
      // Execute the encoded ALU control bits independently of the assembly text.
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
      // Hack destinations update simultaneously: M uses the previous A address.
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
    expect(ram[300]).toBe(5);
    expect(ram[0]).toBe(256);
    expect(ram[1]).toBe(300);
  });
});
