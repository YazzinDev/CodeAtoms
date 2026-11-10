import type { CompilationTrace } from "../../domain/model/compilation/CompilationTrace";
import type { FragmentId } from "../../domain/model/fragment/FragmentId";
import { JackFragmentType } from "../../domain/model/fragment/JackFragmentType";
import { AstFragmentType } from "../../domain/model/fragment/AstFragmentType";
import { VmFragmentType } from "../../domain/model/fragment/VmFragmentType";
import { RelationType } from "../../domain/model/relation/RelationType";
import { JackStage } from "../../domain/model/representation/JackStage";

/**
 * Demonstrates the translation of a let statement assigning 2 + 3 to x.
 * from Jack through AST to VM.
 *
 * Assumes x is a local variable at index 0.
 */
export const demoTraceOld: CompilationTrace = {
  optimizationSteps: [],
  representations: [
    {
      sources: [],
      id: "REP_JACK",
      stage: JackStage.JACK,
      sequenceNumber: 0,
      content: {
        syntax: "jack",
        text: "let x = 2 + 3;",
        lineNumberMappings: [],
        fragmentTextMappings: [
          {
            // The statement covers the complete source expression.
            fragmentId: "J_LET",
            ranges: [{ startOffset: 0, endOffset: 13 }],
          },
          {
            // The assignment target is an independent child fragment.
            fragmentId: "J_TARGET",
            ranges: [{ startOffset: 4, endOffset: 4 }],
          },
          {
            fragmentId: "J_EXPR",
            ranges: [{ startOffset: 8, endOffset: 12 }],
          },
          {
            fragmentId: "J_LEFT",
            ranges: [{ startOffset: 8, endOffset: 8 }],
          },
          {
            fragmentId: "J_OP",
            ranges: [{ startOffset: 10, endOffset: 10 }],
          },
          {
            fragmentId: "J_RIGHT",
            ranges: [{ startOffset: 12, endOffset: 12 }],
          },
        ],
      },
      fragments: [
        { id: "J_LET", type: JackFragmentType.LET_STATEMENT },
        { id: "J_TARGET", type: JackFragmentType.ASSIGNMENT_TARGET },
        { id: "J_EXPR", type: JackFragmentType.BINARY_EXPRESSION },
        { id: "J_LEFT", type: JackFragmentType.INTEGER_CONSTANT },
        { id: "J_OP", type: JackFragmentType.OPERATOR },
        { id: "J_RIGHT", type: JackFragmentType.INTEGER_CONSTANT },
      ],
    },
    {
      sources: [],
      id: "REP_AST",
      stage: JackStage.AST,
      sequenceNumber: 1,
      content: {
        roots: [
          {
            fragmentId: "A_LET",
            label: "LetStatement",
            children: [
              {
                fragmentId: "A_TARGET",
                label: "AssignmentTarget (x)",
                children: [],
              },
              {
                fragmentId: "A_EXPR",
                label: "BinaryExpression (+)",
                children: [
                  {
                    fragmentId: "A_LEFT",
                    label: "IntegerConstant (2)",
                    children: [],
                  },
                  {
                    fragmentId: "A_OP",
                    label: "OperatorNode (+)",
                    children: [],
                  },
                  {
                    fragmentId: "A_RIGHT",
                    label: "IntegerConstant (3)",
                    children: [],
                  },
                ],
              },
            ],
          },
        ],
      },
      fragments: [
        { id: "A_LET", type: AstFragmentType.LET_STATEMENT_NODE },
        { id: "A_TARGET", type: AstFragmentType.ASSIGNMENT_TARGET_NODE },
        { id: "A_EXPR", type: AstFragmentType.BINARY_EXPRESSION_NODE },
        { id: "A_LEFT", type: AstFragmentType.INTEGER_CONSTANT_NODE },
        { id: "A_OP", type: AstFragmentType.OPERATOR_NODE },
        { id: "A_RIGHT", type: AstFragmentType.INTEGER_CONSTANT_NODE },
      ],
    },
    {
      sources: [],
      id: "REP_VM",
      stage: JackStage.VM,
      sequenceNumber: 2,
      content: {
        syntax: "vm",
        text: "push constant 2\npush constant 3\nadd\npop local 0",
        lineNumberMappings: [],
        fragmentTextMappings: [
          {
            fragmentId: "V_LET",
            ranges: [{ startOffset: 0, endOffset: 46 }],
          },
          {
            fragmentId: "V_EXPR",
            ranges: [{ startOffset: 0, endOffset: 34 }],
          },
          {
            fragmentId: "V_PUSH2",
            ranges: [{ startOffset: 0, endOffset: 14 }],
          },
          {
            fragmentId: "V_PUSH3",
            ranges: [{ startOffset: 16, endOffset: 30 }],
          },
          {
            fragmentId: "V_ADD",
            ranges: [{ startOffset: 32, endOffset: 34 }],
          },
          {
            fragmentId: "V_POP",
            ranges: [{ startOffset: 36, endOffset: 46 }],
          },
        ],
      },
      fragments: [
        { id: "V_LET", type: VmFragmentType.VM_INSTRUCTION_BLOCK },
        { id: "V_EXPR", type: VmFragmentType.VM_INSTRUCTION_BLOCK },
        { id: "V_PUSH2", type: VmFragmentType.MEMORY_ACCESS_INSTRUCTION },
        { id: "V_PUSH3", type: VmFragmentType.MEMORY_ACCESS_INSTRUCTION },
        { id: "V_ADD", type: VmFragmentType.ARITHMETIC_INSTRUCTION },
        { id: "V_POP", type: VmFragmentType.MEMORY_ACCESS_INSTRUCTION },
      ],
    },
  ],

  relations: [
    // Structural relations within Jack
    {
      id: "R_J_LET_CONTAINS",
      type: RelationType.CONTAINS,
      sources: new Set<FragmentId>(["J_LET"]),
      targets: new Set<FragmentId>(["J_TARGET", "J_EXPR"]),
    },
    {
      id: "R_J_EXPR_CONTAINS",
      type: RelationType.CONTAINS,
      sources: new Set<FragmentId>(["J_EXPR"]),
      targets: new Set<FragmentId>(["J_LEFT", "J_OP", "J_RIGHT"]),
    },

    // Structural relations within AST
    {
      id: "R_A_LET_CONTAINS",
      type: RelationType.CONTAINS,
      sources: new Set<FragmentId>(["A_LET"]),
      targets: new Set<FragmentId>(["A_TARGET", "A_EXPR"]),
    },
    {
      id: "R_A_EXPR_CONTAINS",
      type: RelationType.CONTAINS,
      sources: new Set<FragmentId>(["A_EXPR"]),
      targets: new Set<FragmentId>(["A_LEFT", "A_OP", "A_RIGHT"]),
    },

    // Structural relations within VM
    {
      id: "R_V_LET_CONTAINS",
      type: RelationType.CONTAINS,
      sources: new Set<FragmentId>(["V_LET"]),
      targets: new Set<FragmentId>(["V_EXPR", "V_POP"]),
    },
    {
      id: "R_V_EXPR_CONTAINS",
      type: RelationType.CONTAINS,
      sources: new Set<FragmentId>(["V_EXPR"]),
      targets: new Set<FragmentId>(["V_PUSH2", "V_PUSH3", "V_ADD"]),
    },

    // Jack to AST mappings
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
      id: "R_J_EXPR_A_EXPR",
      type: RelationType.MAPS_TO,
      sources: new Set<FragmentId>(["J_EXPR"]),
      targets: new Set<FragmentId>(["A_EXPR"]),
    },
    {
      id: "R_J_LEFT_A_LEFT",
      type: RelationType.MAPS_TO,
      sources: new Set<FragmentId>(["J_LEFT"]),
      targets: new Set<FragmentId>(["A_LEFT"]),
    },
    {
      id: "R_J_OP_A_OP",
      type: RelationType.MAPS_TO,
      sources: new Set<FragmentId>(["J_OP"]),
      targets: new Set<FragmentId>(["A_OP"]),
    },
    {
      id: "R_J_RIGHT_A_RIGHT",
      type: RelationType.MAPS_TO,
      sources: new Set<FragmentId>(["J_RIGHT"]),
      targets: new Set<FragmentId>(["A_RIGHT"]),
    },

    // AST to VM mappings
    {
      id: "R_A_LET_V_LET",
      type: RelationType.MAPS_TO,
      sources: new Set<FragmentId>(["A_LET"]),
      targets: new Set<FragmentId>(["V_LET"]),
    },
    {
      // The assignment target determines where the result is stored.
      id: "R_A_TARGET_V_POP",
      type: RelationType.MAPS_TO,
      sources: new Set<FragmentId>(["A_TARGET"]),
      targets: new Set<FragmentId>(["V_POP"]),
    },
    {
      id: "R_A_EXPR_V_EXPR",
      type: RelationType.MAPS_TO,
      sources: new Set<FragmentId>(["A_EXPR"]),
      targets: new Set<FragmentId>(["V_EXPR"]),
    },
    {
      id: "R_A_LEFT_V_PUSH2",
      type: RelationType.MAPS_TO,
      sources: new Set<FragmentId>(["A_LEFT"]),
      targets: new Set<FragmentId>(["V_PUSH2"]),
    },
    {
      id: "R_A_OP_V_ADD",
      type: RelationType.MAPS_TO,
      sources: new Set<FragmentId>(["A_OP"]),
      targets: new Set<FragmentId>(["V_ADD"]),
    },
    {
      id: "R_A_RIGHT_V_PUSH3",
      type: RelationType.MAPS_TO,
      sources: new Set<FragmentId>(["A_RIGHT"]),
      targets: new Set<FragmentId>(["V_PUSH3"]),
    },
  ],
};
