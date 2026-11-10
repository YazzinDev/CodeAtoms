import type { CompilationTrace } from "../../domain/model/compilation/CompilationTrace";
import { OptimizationRule } from "../../domain/model/compilation/OptimizationStep";
import type { Fragment } from "../../domain/model/fragment/Fragment";
import type { FragmentId } from "../../domain/model/fragment/FragmentId";
import type { FragmentType } from "../../domain/model/fragment/FragmentType";
import { JackFragmentType } from "../../domain/model/fragment/JackFragmentType";
import { AstFragmentType } from "../../domain/model/fragment/AstFragmentType";
import { VmFragmentType } from "../../domain/model/fragment/VmFragmentType";
import { HackFragmentType } from "../../domain/model/fragment/HackFragmentType";
import { BinaryFragmentType } from "../../domain/model/fragment/BinaryFragmentType";
import type { Relation } from "../../domain/model/relation/Relation";
import { RelationType } from "../../domain/model/relation/RelationType";
import type { Representation } from "../../domain/model/representation/Representation";
import type { FragmentTextMapping } from "../../domain/model/representation/content/FragmentTextMapping";
import type { TextContent } from "../../domain/model/representation/content/TextContent";
import type { TreeNode } from "../../domain/model/representation/content/TreeNode";
import { JackStage } from "../../domain/model/representation/JackStage";

/**
 * A hand-authored trace of a let statement assigning 2 + 3 to x through all seven stages.
 * Only the assignment is shown: x is local 0 in an existing subroutine frame.
 * Bootstrap, function entry and return are deliberately outside this excerpt.
 * Constant folding produces 5 before VM generation. Optimized AST and Jack
 * are synchronized views of sequence 1, not consecutive compilation steps.
 *
 * Conventions: BachelorarbeitNotizen.md, especially 06./08./12.10.26.
 * Offsets are inclusive. IDs are unique across representations. CONTAINS
 * describes immediate children, while transformation edges point along the pipeline.
 */
export const demoTraceFull: CompilationTrace = createConstantFoldingDemoTrace();

function createFragmentRelation(
  type: RelationType,
  source: FragmentId,
  ...targets: FragmentId[]
): Relation {
  return {
    id: `R_${type}_${source}_${targets.join("_")}`,
    type,
    sources: new Set<FragmentId>([source]),
    targets: new Set<FragmentId>(targets),
  };
}

/** Builds text mappings without maintaining duplicated absolute offsets. */
function createTextRepresentation(
  id: string,
  stage: string,
  displayName: string,
  syntax: string,
  sequenceNumber: number,
  text: string,
  entries: readonly (readonly [FragmentId, FragmentType, number, number])[],
): Representation {
  return {
    id,
    stage,
    displayName,
    sequenceNumber,
    sources: ["Main.jack"],
    content: {
      text,
      syntax,
      lineNumberMappings: [],
      fragmentTextMappings: entries.map(([fragmentId, , startOffset, endOffset]) => ({
        fragmentId,
        ranges: [{ startOffset, endOffset }],
      })),
    },
    fragments: entries.map(([fragmentId, type]) => ({ id: fragmentId, type })),
  };
}

function createTreeNode(fragmentId: FragmentId, label: string, ...children: TreeNode[]): TreeNode {
  return { fragmentId, label, children };
}

function createConstantFoldingDemoTrace(): CompilationTrace {
  const relations: Relation[] = [];
  const jack = createTextRepresentation(
    "REP_JACK",
    JackStage.JACK,
    "Jack",
    "jack",
    0,
    "let x = 2 + 3;",
    [
      ["J_LET", JackFragmentType.LET_STATEMENT, 0, 13],
      ["J_TARGET", JackFragmentType.ASSIGNMENT_TARGET, 4, 4],
      ["J_EXPRESSION", JackFragmentType.BINARY_EXPRESSION, 8, 12],
      ["J_LEFT", JackFragmentType.INTEGER_CONSTANT, 8, 8],
      ["J_OPERATOR", JackFragmentType.OPERATOR, 10, 10],
      ["J_RIGHT", JackFragmentType.INTEGER_CONSTANT, 12, 12],
    ],
  );
  const ast: Representation = {
    id: "REP_AST",
    stage: JackStage.AST,
    displayName: "AST",
    sequenceNumber: 0,
    sources: ["Main.jack"],
    content: {
      roots: [
        createTreeNode(
          "A_LET",
          "LetStatement",
          createTreeNode("A_TARGET", "AssignmentTarget (x)"),
          createTreeNode(
            "A_EXPRESSION",
            "BinaryExpression",
            createTreeNode("A_LEFT", "IntegerConstant (2)"),
            createTreeNode("A_OPERATOR", "Operator (+)"),
            createTreeNode("A_RIGHT", "IntegerConstant (3)"),
          ),
        ),
      ],
    },
    fragments: [
      { id: "A_LET", type: AstFragmentType.LET_STATEMENT_NODE },
      { id: "A_TARGET", type: AstFragmentType.ASSIGNMENT_TARGET_NODE },
      { id: "A_EXPRESSION", type: AstFragmentType.BINARY_EXPRESSION_NODE },
      { id: "A_LEFT", type: AstFragmentType.INTEGER_CONSTANT_NODE },
      { id: "A_OPERATOR", type: AstFragmentType.OPERATOR_NODE },
      { id: "A_RIGHT", type: AstFragmentType.INTEGER_CONSTANT_NODE },
    ],
  };
  const optimizedAst: Representation = {
    id: "REP_OPTIMIZED_AST_1",
    stage: JackStage.OPTIMIZED_AST,
    displayName: "Optimized AST",
    sequenceNumber: 1,
    sources: ["Main.jack"],
    content: {
      roots: [
        createTreeNode(
          "O_LET",
          "LetStatement",
          createTreeNode("O_TARGET", "AssignmentTarget (x)"),
          createTreeNode("O_VALUE", "IntegerConstant (5)"),
        ),
      ],
    },
    fragments: [
      { id: "O_LET", type: AstFragmentType.LET_STATEMENT_NODE },
      { id: "O_TARGET", type: AstFragmentType.ASSIGNMENT_TARGET_NODE },
      { id: "O_VALUE", type: AstFragmentType.INTEGER_CONSTANT_NODE },
    ],
  };
  const optimizedJack = createTextRepresentation(
    "REP_OPTIMIZED_JACK_1",
    JackStage.OPTIMIZED_JACK,
    "Optimized Jack",
    "jack",
    1,
    "let x = 5;",
    [
      ["OJ_LET", JackFragmentType.LET_STATEMENT, 0, 9],
      ["OJ_TARGET", JackFragmentType.ASSIGNMENT_TARGET, 4, 4],
      ["OJ_VALUE", JackFragmentType.INTEGER_CONSTANT, 8, 8],
    ],
  );
  const vm = createTextRepresentation(
    "REP_VM",
    JackStage.VM,
    "VM",
    "vm",
    2,
    "push constant 5\npop local 0",
    [
      ["V_LET", VmFragmentType.VM_INSTRUCTION_BLOCK, 0, 26],
      ["V_VALUE", VmFragmentType.MEMORY_ACCESS_INSTRUCTION, 0, 14],
      ["V_TARGET", VmFragmentType.MEMORY_ACCESS_INSTRUCTION, 16, 26],
    ],
  );

  relations.push(
    createFragmentRelation(RelationType.CONTAINS, "J_LET", "J_TARGET", "J_EXPRESSION"),
    createFragmentRelation(
      RelationType.CONTAINS,
      "J_EXPRESSION",
      "J_LEFT",
      "J_OPERATOR",
      "J_RIGHT",
    ),
    createFragmentRelation(RelationType.CONTAINS, "A_LET", "A_TARGET", "A_EXPRESSION"),
    createFragmentRelation(
      RelationType.CONTAINS,
      "A_EXPRESSION",
      "A_LEFT",
      "A_OPERATOR",
      "A_RIGHT",
    ),
    createFragmentRelation(RelationType.CONTAINS, "O_LET", "O_TARGET", "O_VALUE"),
    createFragmentRelation(RelationType.CONTAINS, "OJ_LET", "OJ_TARGET", "OJ_VALUE"),
    createFragmentRelation(RelationType.CONTAINS, "V_LET", "V_VALUE", "V_TARGET"),
  );
  for (const part of ["LET", "TARGET", "EXPRESSION", "LEFT", "OPERATOR", "RIGHT"]) {
    relations.push(createFragmentRelation(RelationType.MAPS_TO, `J_${part}`, `A_${part}`));
  }
  relations.push(
    createFragmentRelation(RelationType.MAPS_TO, "A_LET", "O_LET"),
    createFragmentRelation(RelationType.MAPS_TO, "A_TARGET", "O_TARGET"),
    createFragmentRelation(RelationType.OPTIMIZED_TO, "A_EXPRESSION", "O_VALUE"),
  );
  // The folded operands/operator have contextual correspondence via A_EXPRESSION.
  // VM is generated from the optimized AST, not from regenerated Jack text.
  for (const part of ["LET", "TARGET", "VALUE"]) {
    relations.push(
      createFragmentRelation(RelationType.MAPS_TO, `O_${part}`, `OJ_${part}`),
      createFragmentRelation(RelationType.MAPS_TO, `O_${part}`, `V_${part}`),
    );
  }

  // Explicit instruction/word pairs keep this fixture independent of an assembler.
  // SP=0, LCL=1 and R13=13 are predefined RAM symbols, not ROM labels.
  // D+M is the canonical Hack comp spelling (rather than the alias M+D).
  const blocks = [
    {
      part: "VALUE",
      instructions: [
        ["@5", "0000000000000101"],
        ["D=A", "1110110000010000"],
        ["@SP", "0000000000000000"],
        ["A=M", "1111110000100000"],
        ["M=D", "1110001100001000"],
        ["@SP", "0000000000000000"],
        ["M=M+1", "1111110111001000"],
      ],
    },
    {
      part: "TARGET",
      instructions: [
        ["@0", "0000000000000000"],
        ["D=A", "1110110000010000"],
        ["@LCL", "0000000000000001"],
        ["D=D+M", "1111000010010000"],
        ["@R13", "0000000000001101"],
        ["M=D", "1110001100001000"],
        ["@SP", "0000000000000000"],
        ["AM=M-1", "1111110010101000"],
        ["D=M", "1111110000010000"],
        ["@R13", "0000000000001101"],
        ["A=M", "1111110000100000"],
        ["M=D", "1110001100001000"],
      ],
    },
  ] as const;
  const hackFragments: Fragment[] = [];
  const binaryFragments: Fragment[] = [];
  const hackMappings: FragmentTextMapping[] = [];
  const binaryMappings: FragmentTextMapping[] = [];
  const hackLines: string[] = [];
  const binaryLines: string[] = [];
  let hackOffset = 0;
  let binaryOffset = 0;

  function addFragment(
    fragments: Fragment[],
    mappings: FragmentTextMapping[],
    id: FragmentId,
    type: FragmentType,
    startOffset: number,
    endOffset: number,
  ): void {
    fragments.push({ id, type });
    mappings.push({ fragmentId: id, ranges: [{ startOffset, endOffset }] });
  }

  for (const block of blocks) {
    const hackStart = hackOffset;
    const binaryStart = binaryOffset;
    const hackChildren: FragmentId[] = [];
    const binaryChildren: FragmentId[] = [];

    for (const [assembly, word] of block.instructions) {
      // Zero-based instruction numbering is also the ROM address in this excerpt.
      const instruction = hackLines.length;
      const h = `H_${instruction}`;
      const b = `B_${instruction}`;
      const isAddress = assembly.startsWith("@");
      addFragment(
        hackFragments,
        hackMappings,
        h,
        isAddress ? HackFragmentType.A_INSTRUCTION : HackFragmentType.C_INSTRUCTION,
        hackOffset,
        hackOffset + assembly.length - 1,
      );
      addFragment(
        binaryFragments,
        binaryMappings,
        b,
        BinaryFragmentType.BINARY_INSTRUCTION,
        binaryOffset,
        binaryOffset + 15,
      );
      addFragment(
        binaryFragments,
        binaryMappings,
        `${b}_OPCODE`,
        BinaryFragmentType.BINARY_OPCODE,
        binaryOffset,
        binaryOffset + (isAddress ? 0 : 2),
      );
      const hFields: FragmentId[] = [];
      const bFields = [`${b}_OPCODE`];

      function addMappedInstructionFields(
        name: string,
        hackType: FragmentType,
        binaryType: FragmentType,
        fieldStart: number,
        fieldEnd: number,
        bitStart: number,
        bitEnd: number,
      ): void {
        const hField = `${h}_${name}`;
        const bField = `${b}_${name}`;
        addFragment(
          hackFragments,
          hackMappings,
          hField,
          hackType,
          hackOffset + fieldStart,
          hackOffset + fieldEnd,
        );
        addFragment(
          binaryFragments,
          binaryMappings,
          bField,
          binaryType,
          binaryOffset + bitStart,
          binaryOffset + bitEnd,
        );
        hFields.push(hField);
        bFields.push(bField);
        relations.push(createFragmentRelation(RelationType.MAPS_TO, hField, bField));
      }

      if (isAddress) {
        addMappedInstructionFields(
          "ADDRESS",
          HackFragmentType.HACK_ADDRESS_VALUE,
          BinaryFragmentType.BINARY_ADDRESS_VALUE,
          1,
          assembly.length - 1,
          1,
          15,
        );
      } else {
        const equals = assembly.indexOf("=");
        addMappedInstructionFields(
          "DEST",
          HackFragmentType.HACK_DEST,
          BinaryFragmentType.BINARY_DEST,
          0,
          equals - 1,
          10,
          12,
        );
        addMappedInstructionFields(
          "COMP",
          HackFragmentType.HACK_COMP,
          BinaryFragmentType.BINARY_COMP,
          equals + 1,
          assembly.length - 1,
          3,
          9,
        );
        // The implicit null encoding still has bits even though there is no textual jump field.
        addFragment(
          binaryFragments,
          binaryMappings,
          `${b}_JUMP`,
          BinaryFragmentType.BINARY_JUMP,
          binaryOffset + 13,
          binaryOffset + 15,
        );
        bFields.push(`${b}_JUMP`);
      }
      // Opcode and absent jump are contextual through the instruction mapping.
      // Hack helper instructions inherit their source context through the containing block.
      relations.push(
        createFragmentRelation(RelationType.CONTAINS, h, ...hFields),
        createFragmentRelation(RelationType.CONTAINS, b, ...bFields),
        createFragmentRelation(RelationType.MAPS_TO, h, b),
      );
      hackChildren.push(h);
      binaryChildren.push(b);
      hackLines.push(assembly);
      binaryLines.push(word);
      hackOffset += assembly.length + 1;
      binaryOffset += word.length + 1;
    }
    addFragment(
      hackFragments,
      hackMappings,
      `H_${block.part}`,
      HackFragmentType.HACK_INSTRUCTION_BLOCK,
      hackStart,
      hackOffset - 2,
    );
    addFragment(
      binaryFragments,
      binaryMappings,
      `B_${block.part}`,
      BinaryFragmentType.BINARY_INSTRUCTION_BLOCK,
      binaryStart,
      binaryOffset - 2,
    );
    relations.push(
      createFragmentRelation(RelationType.CONTAINS, `H_${block.part}`, ...hackChildren),
      createFragmentRelation(RelationType.CONTAINS, `B_${block.part}`, ...binaryChildren),
      createFragmentRelation(RelationType.MAPS_TO, `V_${block.part}`, `H_${block.part}`),
      createFragmentRelation(RelationType.MAPS_TO, `H_${block.part}`, `B_${block.part}`),
    );
  }
  addFragment(
    hackFragments,
    hackMappings,
    "H_LET",
    HackFragmentType.HACK_INSTRUCTION_BLOCK,
    0,
    hackOffset - 2,
  );
  addFragment(
    binaryFragments,
    binaryMappings,
    "B_LET",
    BinaryFragmentType.BINARY_INSTRUCTION_BLOCK,
    0,
    binaryOffset - 2,
  );
  relations.push(
    createFragmentRelation(RelationType.CONTAINS, "H_LET", "H_VALUE", "H_TARGET"),
    createFragmentRelation(RelationType.CONTAINS, "B_LET", "B_VALUE", "B_TARGET"),
    createFragmentRelation(RelationType.MAPS_TO, "V_LET", "H_LET"),
    createFragmentRelation(RelationType.MAPS_TO, "H_LET", "B_LET"),
  );
  const hackContent: TextContent = {
    syntax: "hack",
    lineNumberMappings: [],
    text: hackLines.join("\n"),
    fragmentTextMappings: hackMappings,
  };
  const binaryContent: TextContent = {
    lineNumberMappings: [],
    text: binaryLines.join("\n"),
    fragmentTextMappings: binaryMappings,
  };
  return {
    optimizationSteps: [
      {
        rule: OptimizationRule.CONSTANT_FOLDING,
        explanation: "Evaluate constant operands.",
        sourceFile: "Main.jack",
        beforeRepresentationIds: ["REP_JACK", "REP_AST"],
        afterRepresentationIds: ["REP_OPTIMIZED_JACK_1", "REP_OPTIMIZED_AST_1"],
        relationId: "R_OPTIMIZED_TO_A_EXPRESSION_O_VALUE",
      },
    ],
    representations: [
      jack,
      ast,
      optimizedAst,
      optimizedJack,
      vm,
      {
        sources: ["Main.jack"],
        id: "REP_HACK",
        stage: JackStage.HACK,
        displayName: "Hack",
        sequenceNumber: 3,
        content: hackContent,
        fragments: hackFragments,
      },
      {
        sources: ["Main.jack"],
        id: "REP_BINARY",
        stage: JackStage.BINARY,
        displayName: "Binary",
        sequenceNumber: 4,
        content: binaryContent,
        fragments: binaryFragments,
      },
    ],
    relations,
  };
}
