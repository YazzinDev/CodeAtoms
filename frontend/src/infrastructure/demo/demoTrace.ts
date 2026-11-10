import type { CompilationTrace } from "../../domain/model/compilation/CompilationTrace";
import type { FragmentId } from "../../domain/model/fragment/FragmentId";
import type { Fragment } from "../../domain/model/fragment/Fragment";
import type { FragmentType } from "../../domain/model/fragment/FragmentType";
import { JackFragmentType } from "../../domain/model/fragment/JackFragmentType";
import { AstFragmentType } from "../../domain/model/fragment/AstFragmentType";
import { VmFragmentType } from "../../domain/model/fragment/VmFragmentType";
import { HackFragmentType } from "../../domain/model/fragment/HackFragmentType";
import { BinaryFragmentType } from "../../domain/model/fragment/BinaryFragmentType";
import type { Relation } from "../../domain/model/relation/Relation";
import { RelationType } from "../../domain/model/relation/RelationType";
import type { FragmentTextMapping } from "../../domain/model/representation/content/FragmentTextMapping";
import { JackStage } from "../../domain/model/representation/JackStage";

const machineTrace = createArrayAssignmentMachineTrace();

/**
 * Demonstrates an array assignment from Jack through AST, VM, Hack and binary.
 * Assumes a is a local variable at index 0 and i is a local variable at index 1.
 * Only the assignment is shown, without bootstrap, function entry or return.
 * Offsets are inclusive, and the machine stages are illustrative translations.
 */
export const demoTrace: CompilationTrace = {
  optimizationSteps: [],
  representations: [
    {
      sources: [],
      id: "REP_JACK",
      stage: JackStage.JACK,
      displayName: "Jack",
      sequenceNumber: 0,
      content: {
        syntax: "jack",
        text: "let a[i] = 5;",
        lineNumberMappings: [],
        fragmentTextMappings: [
          {
            fragmentId: "J_LET",
            ranges: [{ startOffset: 0, endOffset: 12 }],
          },
          {
            // The target includes the array name, brackets and index expression.
            fragmentId: "J_TARGET",
            ranges: [{ startOffset: 4, endOffset: 7 }],
          },
          {
            fragmentId: "J_INDEX",
            ranges: [{ startOffset: 6, endOffset: 6 }],
          },
          {
            fragmentId: "J_VALUE",
            ranges: [{ startOffset: 11, endOffset: 11 }],
          },
        ],
      },
      fragments: [
        { id: "J_LET", type: JackFragmentType.LET_STATEMENT },
        { id: "J_TARGET", type: JackFragmentType.ASSIGNMENT_TARGET },
        { id: "J_INDEX", type: JackFragmentType.VARIABLE_REFERENCE },
        { id: "J_VALUE", type: JackFragmentType.INTEGER_CONSTANT },
      ],
    },
    {
      sources: [],
      id: "REP_AST",
      stage: JackStage.AST,
      displayName: "AST",
      sequenceNumber: 1,
      content: {
        roots: [
          {
            fragmentId: "A_LET",
            label: "LetStatement",
            children: [
              {
                // One AssignmentTargetNode with the optional index expression present.
                fragmentId: "A_TARGET",
                label: "AssignmentTarget (a[i])",
                children: [
                  {
                    fragmentId: "A_INDEX",
                    label: "VariableReference (i)",
                    children: [],
                  },
                ],
              },
              {
                fragmentId: "A_VALUE",
                label: "IntegerConstant (5)",
                children: [],
              },
            ],
          },
        ],
      },
      fragments: [
        { id: "A_LET", type: AstFragmentType.LET_STATEMENT_NODE },
        { id: "A_TARGET", type: AstFragmentType.ASSIGNMENT_TARGET_NODE },
        { id: "A_INDEX", type: AstFragmentType.VARIABLE_REFERENCE_NODE },
        { id: "A_VALUE", type: AstFragmentType.INTEGER_CONSTANT_NODE },
      ],
    },
    {
      sources: [],
      id: "REP_VM",
      stage: JackStage.VM,
      displayName: "VM",
      sequenceNumber: 2,
      content: {
        syntax: "vm",
        text:
          "push local 0\n" +
          "push local 1\n" +
          "add\n" +
          "push constant 5\n" +
          "pop temp 0\n" +
          "pop pointer 1\n" +
          "push temp 0\n" +
          "pop that 0",
        lineNumberMappings: [],
        fragmentTextMappings: [
          {
            fragmentId: "V_LET",
            ranges: [{ startOffset: 0, endOffset: 92 }],
          },
          {
            // Address calculation and storage implement one semantic target.
            // The value expression between these ranges belongs to V_VALUE.
            fragmentId: "V_TARGET",
            ranges: [
              { startOffset: 0, endOffset: 28 },
              { startOffset: 46, endOffset: 92 },
            ],
          },
          {
            fragmentId: "V_ARRAY_BASE",
            ranges: [{ startOffset: 0, endOffset: 11 }],
          },
          {
            // The index expression directly produces this instruction.
            fragmentId: "V_INDEX",
            ranges: [{ startOffset: 13, endOffset: 24 }],
          },
          {
            fragmentId: "V_ADDRESS_ADD",
            ranges: [{ startOffset: 26, endOffset: 28 }],
          },
          {
            fragmentId: "V_VALUE",
            ranges: [{ startOffset: 30, endOffset: 44 }],
          },
          {
            fragmentId: "V_SAVE_VALUE",
            ranges: [{ startOffset: 46, endOffset: 55 }],
          },
          {
            fragmentId: "V_SET_POINTER",
            ranges: [{ startOffset: 57, endOffset: 69 }],
          },
          {
            fragmentId: "V_RESTORE_VALUE",
            ranges: [{ startOffset: 71, endOffset: 81 }],
          },
          {
            fragmentId: "V_WRITE_ELEMENT",
            ranges: [{ startOffset: 83, endOffset: 92 }],
          },
        ],
      },
      fragments: [
        { id: "V_LET", type: VmFragmentType.VM_INSTRUCTION_BLOCK },
        { id: "V_TARGET", type: VmFragmentType.VM_INSTRUCTION_BLOCK },
        { id: "V_ARRAY_BASE", type: VmFragmentType.MEMORY_ACCESS_INSTRUCTION },
        { id: "V_INDEX", type: VmFragmentType.MEMORY_ACCESS_INSTRUCTION },
        { id: "V_ADDRESS_ADD", type: VmFragmentType.ARITHMETIC_INSTRUCTION },
        { id: "V_VALUE", type: VmFragmentType.MEMORY_ACCESS_INSTRUCTION },
        { id: "V_SAVE_VALUE", type: VmFragmentType.MEMORY_ACCESS_INSTRUCTION },
        { id: "V_SET_POINTER", type: VmFragmentType.MEMORY_ACCESS_INSTRUCTION },
        { id: "V_RESTORE_VALUE", type: VmFragmentType.MEMORY_ACCESS_INSTRUCTION },
        { id: "V_WRITE_ELEMENT", type: VmFragmentType.MEMORY_ACCESS_INSTRUCTION },
      ],
    },
    ...machineTrace.representations,
  ],

  relations: [
    // Structure within Jack
    {
      id: "R_J_LET_CONTAINS",
      type: RelationType.CONTAINS,
      sources: new Set<FragmentId>(["J_LET"]),
      targets: new Set<FragmentId>(["J_TARGET", "J_VALUE"]),
    },
    {
      id: "R_J_TARGET_CONTAINS",
      type: RelationType.CONTAINS,
      sources: new Set<FragmentId>(["J_TARGET"]),
      targets: new Set<FragmentId>(["J_INDEX"]),
    },

    // Structure within AST
    {
      id: "R_A_LET_CONTAINS",
      type: RelationType.CONTAINS,
      sources: new Set<FragmentId>(["A_LET"]),
      targets: new Set<FragmentId>(["A_TARGET", "A_VALUE"]),
    },
    {
      id: "R_A_TARGET_CONTAINS",
      type: RelationType.CONTAINS,
      sources: new Set<FragmentId>(["A_TARGET"]),
      targets: new Set<FragmentId>(["A_INDEX"]),
    },

    // Structure within VM
    {
      id: "R_V_LET_CONTAINS",
      type: RelationType.CONTAINS,
      sources: new Set<FragmentId>(["V_LET"]),
      targets: new Set<FragmentId>(["V_TARGET", "V_VALUE"]),
    },
    {
      id: "R_V_TARGET_CONTAINS",
      type: RelationType.CONTAINS,
      sources: new Set<FragmentId>(["V_TARGET"]),
      targets: new Set<FragmentId>([
        "V_ARRAY_BASE",
        "V_INDEX",
        "V_ADDRESS_ADD",
        "V_SAVE_VALUE",
        "V_SET_POINTER",
        "V_RESTORE_VALUE",
        "V_WRITE_ELEMENT",
      ]),
    },

    // Jack to AST
    {
      id: "R_J_LET_A_LET",
      type: RelationType.MAPS_TO,
      sources: new Set<FragmentId>(["J_LET"]),
      targets: new Set<FragmentId>(["A_LET"]),
    },
    {
      id: "R_J_TARGET_A_TARGET",
      type: RelationType.MAPS_TO,
      sources: new Set<FragmentId>(["J_TARGET"]),
      targets: new Set<FragmentId>(["A_TARGET"]),
    },
    {
      id: "R_J_INDEX_A_INDEX",
      type: RelationType.MAPS_TO,
      sources: new Set<FragmentId>(["J_INDEX"]),
      targets: new Set<FragmentId>(["A_INDEX"]),
    },
    {
      id: "R_J_VALUE_A_VALUE",
      type: RelationType.MAPS_TO,
      sources: new Set<FragmentId>(["J_VALUE"]),
      targets: new Set<FragmentId>(["A_VALUE"]),
    },

    // AST to VM
    {
      id: "R_A_LET_V_LET",
      type: RelationType.MAPS_TO,
      sources: new Set<FragmentId>(["A_LET"]),
      targets: new Set<FragmentId>(["V_LET"]),
    },
    {
      // The target maps to two non-contiguous VM regions represented by one fragment.
      id: "R_A_TARGET_V_TARGET",
      type: RelationType.MAPS_TO,
      sources: new Set<FragmentId>(["A_TARGET"]),
      targets: new Set<FragmentId>(["V_TARGET"]),
    },
    {
      id: "R_A_INDEX_V_INDEX",
      type: RelationType.MAPS_TO,
      sources: new Set<FragmentId>(["A_INDEX"]),
      targets: new Set<FragmentId>(["V_INDEX"]),
    },
    {
      id: "R_A_VALUE_V_VALUE",
      type: RelationType.MAPS_TO,
      sources: new Set<FragmentId>(["A_VALUE"]),
      targets: new Set<FragmentId>(["V_VALUE"]),
    },
    ...machineTrace.relations,
  ],
};

/** Builds instruction and field mappings while keeping offsets in sync. */
function createArrayAssignmentMachineTrace(): CompilationTrace {
  // Explicit instruction/word pairs avoid depending on a demo assembler.
  // SP=0, LCL=1, THAT=4, temp 0=5 and R13=13 are predefined RAM locations.
  const pushD = [
    ["@SP", "0000000000000000"],
    ["A=M", "1111110000100000"],
    ["M=D", "1110001100001000"],
    ["@SP", "0000000000000000"],
    ["M=M+1", "1111110111001000"],
  ] as const;
  const popD = [
    ["@SP", "0000000000000000"],
    ["AM=M-1", "1111110010101000"],
    ["D=M", "1111110000010000"],
  ] as const;
  const blocks = [
    {
      part: "ARRAY_BASE",
      instructions: [
        ["@0", "0000000000000000"],
        ["D=A", "1110110000010000"],
        ["@LCL", "0000000000000001"],
        ["A=D+M", "1111000010100000"],
        ["D=M", "1111110000010000"],
        ...pushD,
      ],
    },
    {
      part: "INDEX",
      instructions: [
        ["@1", "0000000000000001"],
        ["D=A", "1110110000010000"],
        ["@LCL", "0000000000000001"],
        ["A=D+M", "1111000010100000"],
        ["D=M", "1111110000010000"],
        ...pushD,
      ],
    },
    {
      part: "ADDRESS_ADD",
      instructions: [...popD, ["A=A-1", "1110110010100000"], ["M=D+M", "1111000010001000"]],
    },
    {
      part: "VALUE",
      instructions: [["@5", "0000000000000101"], ["D=A", "1110110000010000"], ...pushD],
    },
    {
      part: "SAVE_VALUE",
      instructions: [...popD, ["@5", "0000000000000101"], ["M=D", "1110001100001000"]],
    },
    {
      part: "SET_POINTER",
      instructions: [...popD, ["@THAT", "0000000000000100"], ["M=D", "1110001100001000"]],
    },
    {
      part: "RESTORE_VALUE",
      instructions: [["@5", "0000000000000101"], ["D=M", "1111110000010000"], ...pushD],
    },
    {
      part: "WRITE_ELEMENT",
      instructions: [
        ["@0", "0000000000000000"],
        ["D=A", "1110110000010000"],
        ["@THAT", "0000000000000100"],
        ["D=D+M", "1111000010010000"],
        ["@R13", "0000000000001101"],
        ["M=D", "1110001100001000"],
        ...popD,
        ["@R13", "0000000000001101"],
        ["A=M", "1111110000100000"],
        ["M=D", "1110001100001000"],
      ],
    },
  ] as const;
  const relations: Relation[] = [];
  function addFragmentRelation(type: RelationType, source: FragmentId, ...targets: FragmentId[]) {
    relations.push({
      id: `R_${type}_${source}_${targets.join("_")}`,
      type,
      sources: new Set([source]),
      targets: new Set(targets),
    });
  }

  const representations = ([JackStage.HACK, JackStage.BINARY] as const).map((stage, stageIndex) => {
    const binary = stage === JackStage.BINARY;
    const prefix = binary ? "B" : "H";
    const fragments: Fragment[] = [];
    const fragmentTextMappings: FragmentTextMapping[] = [];
    const lines: string[] = [];
    let offset = 0;
    function addFragmentWithTextRanges(
      id: FragmentId,
      type: FragmentType,
      ranges: FragmentTextMapping["ranges"],
    ) {
      fragments.push({ id, type });
      fragmentTextMappings.push({ fragmentId: id, ranges });
    }
    function createTextRanges(startOffset: number, endOffset: number) {
      return [{ startOffset, endOffset }];
    }
    for (const block of blocks) {
      const start = offset;
      const children: FragmentId[] = [];
      for (const [assembly, word] of block.instructions) {
        const id = `${prefix}_${lines.length}`;
        const text = binary ? word : assembly;
        const address = assembly.startsWith("@");
        addFragmentWithTextRanges(
          id,
          binary
            ? BinaryFragmentType.BINARY_INSTRUCTION
            : address
              ? HackFragmentType.A_INSTRUCTION
              : HackFragmentType.C_INSTRUCTION,
          createTextRanges(offset, offset + text.length - 1),
        );
        const fields: FragmentId[] = [];
        function addInstructionFieldFragment(
          name: string,
          type: FragmentType,
          fieldStart: number,
          fieldEnd: number,
        ) {
          const fieldId = `${id}_${name}`;
          addFragmentWithTextRanges(
            fieldId,
            type,
            createTextRanges(offset + fieldStart, offset + fieldEnd),
          );
          fields.push(fieldId);
          if (binary && name !== "OPCODE" && name !== "JUMP") {
            addFragmentRelation(RelationType.MAPS_TO, `H_${lines.length}_${name}`, fieldId);
          }
        }
        if (binary) {
          addInstructionFieldFragment(
            "OPCODE",
            BinaryFragmentType.BINARY_OPCODE,
            0,
            address ? 0 : 2,
          );
        }
        if (address) {
          addInstructionFieldFragment(
            "ADDRESS",
            binary ? BinaryFragmentType.BINARY_ADDRESS_VALUE : HackFragmentType.HACK_ADDRESS_VALUE,
            1,
            text.length - 1,
          );
        } else {
          const equals = assembly.indexOf("=");
          addInstructionFieldFragment(
            "DEST",
            binary ? BinaryFragmentType.BINARY_DEST : HackFragmentType.HACK_DEST,
            binary ? 10 : 0,
            binary ? 12 : equals - 1,
          );
          addInstructionFieldFragment(
            "COMP",
            binary ? BinaryFragmentType.BINARY_COMP : HackFragmentType.HACK_COMP,
            binary ? 3 : equals + 1,
            binary ? 9 : assembly.length - 1,
          );
          if (binary) {
            // An absent assembly jump still occupies three bits in the word.
            addInstructionFieldFragment("JUMP", BinaryFragmentType.BINARY_JUMP, 13, 15);
          }
        }
        addFragmentRelation(RelationType.CONTAINS, id, ...fields);
        if (binary) {
          addFragmentRelation(RelationType.MAPS_TO, `H_${lines.length}`, id);
        }
        children.push(id);
        lines.push(text);
        offset += text.length + 1;
      }
      const blockId = `${prefix}_${block.part}`;
      addFragmentWithTextRanges(
        blockId,
        binary
          ? BinaryFragmentType.BINARY_INSTRUCTION_BLOCK
          : HackFragmentType.HACK_INSTRUCTION_BLOCK,
        createTextRanges(start, offset - 2),
      );
      addFragmentRelation(RelationType.CONTAINS, blockId, ...children);
      addFragmentRelation(RelationType.MAPS_TO, `${binary ? "H" : "V"}_${block.part}`, blockId);
    }
    const targetParts = blocks.filter((block) => block.part !== "VALUE");
    // The semantic target spans disjoint regions around the value expression.
    addFragmentWithTextRanges(
      `${prefix}_TARGET`,
      binary
        ? BinaryFragmentType.BINARY_INSTRUCTION_BLOCK
        : HackFragmentType.HACK_INSTRUCTION_BLOCK,
      targetParts.flatMap(
        (block) =>
          fragmentTextMappings.find((mapping) => mapping.fragmentId === `${prefix}_${block.part}`)!
            .ranges,
      ),
    );
    addFragmentWithTextRanges(
      `${prefix}_LET`,
      binary
        ? BinaryFragmentType.BINARY_INSTRUCTION_BLOCK
        : HackFragmentType.HACK_INSTRUCTION_BLOCK,
      createTextRanges(0, offset - 2),
    );
    addFragmentRelation(
      RelationType.CONTAINS,
      `${prefix}_TARGET`,
      ...targetParts.map((block) => `${prefix}_${block.part}`),
    );
    addFragmentRelation(
      RelationType.CONTAINS,
      `${prefix}_LET`,
      `${prefix}_TARGET`,
      `${prefix}_VALUE`,
    );
    for (const part of ["LET", "TARGET"]) {
      addFragmentRelation(
        RelationType.MAPS_TO,
        `${binary ? "H" : "V"}_${part}`,
        `${prefix}_${part}`,
      );
    }
    return {
      sources: [],
      id: `REP_${stage}`,
      stage,
      displayName: binary ? "Binary" : "Hack",
      sequenceNumber: 3 + stageIndex,
      content: {
        text: lines.join("\n"),
        lineNumberMappings: [],
        fragmentTextMappings,
        ...(binary ? {} : { syntax: "hack" }),
      },
      fragments,
    };
  });
  return {
    optimizationSteps: [],
    representations,
    relations,
  };
}
