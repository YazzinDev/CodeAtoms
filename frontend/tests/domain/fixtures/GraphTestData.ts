import type { CompilationTrace } from "../../../src/domain/model/compilation/CompilationTrace";
import { OptimizationRule } from "../../../src/domain/model/compilation/OptimizationStep";
import type { FragmentId } from "../../../src/domain/model/fragment/FragmentId";
import { JackFragmentType } from "../../../src/domain/model/fragment/JackFragmentType";
import { AstFragmentType } from "../../../src/domain/model/fragment/AstFragmentType";
import { VmFragmentType } from "../../../src/domain/model/fragment/VmFragmentType";
import { HackFragmentType } from "../../../src/domain/model/fragment/HackFragmentType";
import type { Relation } from "../../../src/domain/model/relation/Relation";
import { RelationType } from "../../../src/domain/model/relation/RelationType";
import type { Representation } from "../../../src/domain/model/representation/Representation";
import { JackStage } from "../../../src/domain/model/representation/JackStage";

/**
 * Provides reusable compilation traces for domain graph tests.
 * Each factory creates an independent test scenario.
 */
export class GraphTestData {
  /**
   * Basic parsing scenario:
   *
   * JACK "2+3" --MAPS_TO--> AST BinaryExpression
   *
   * Both representations contain three child fragments:
   * left operand, operator, and right operand.
   *
   * Only the expression-level mapping is included here.
   */
  static createBaseTrace(): CompilationTrace {
    return {
      optimizationSteps: [],
      representations: [
        {
          sources: [],
          id: "REP_JACK",
          stage: JackStage.JACK,
          sequenceNumber: 0,
          content: {
            text: "2+3",
            lineNumberMappings: [],
            fragmentTextMappings: [
              {
                fragmentId: "J_EXPR",
                ranges: [{ startOffset: 0, endOffset: 2 }],
              },
              {
                fragmentId: "J_LEFT",
                ranges: [{ startOffset: 0, endOffset: 0 }],
              },
              {
                fragmentId: "J_OP",
                ranges: [{ startOffset: 1, endOffset: 1 }],
              },
              {
                fragmentId: "J_RIGHT",
                ranges: [{ startOffset: 2, endOffset: 2 }],
              },
            ],
          },
          fragments: [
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
                fragmentId: "A_EXPR",
                label: "BinaryExpression (+)",
                children: [
                  { fragmentId: "A_LEFT", label: "2", children: [] },
                  { fragmentId: "A_OP", label: "+", children: [] },
                  { fragmentId: "A_RIGHT", label: "3", children: [] },
                ],
              },
            ],
          },
          fragments: [
            { id: "A_EXPR", type: AstFragmentType.BINARY_EXPRESSION_NODE },
            { id: "A_LEFT", type: AstFragmentType.INTEGER_CONSTANT_NODE },
            { id: "A_OP", type: AstFragmentType.OPERATOR_NODE },
            { id: "A_RIGHT", type: AstFragmentType.INTEGER_CONSTANT_NODE },
          ],
        },
      ],
      relations: [
        {
          id: "R_J_CONTAINS",
          type: RelationType.CONTAINS,
          sources: new Set<FragmentId>(["J_EXPR"]),
          targets: new Set<FragmentId>(["J_LEFT", "J_OP", "J_RIGHT"]),
        },
        {
          id: "R_A_CONTAINS",
          type: RelationType.CONTAINS,
          sources: new Set<FragmentId>(["A_EXPR"]),
          targets: new Set<FragmentId>(["A_LEFT", "A_OP", "A_RIGHT"]),
        },
        {
          id: "R_EXPR",
          type: RelationType.MAPS_TO,
          sources: new Set<FragmentId>(["J_EXPR"]),
          targets: new Set<FragmentId>(["A_EXPR"]),
        },
      ],
    };
  }

  /**
   * Complete translation scenario:
   *
   * J_LEFT  (2) --> A_LEFT  (2) --> V_PUSH2
   * J_OP    (+) --> A_OP    (+) --> V_ADD
   * J_RIGHT (3) --> A_RIGHT (3) --> V_PUSH3
   *
   * Every operand follows its own transformation path.
   */
  static createPipelineTrace(): CompilationTrace {
    const baseTrace: CompilationTrace = this.createBaseTrace();

    const representations: Representation[] = baseTrace.representations.slice();
    const relations: Relation[] = baseTrace.relations.slice();

    representations.push({
      sources: [],
      id: "REP_VM",
      stage: JackStage.VM,
      sequenceNumber: 2,
      content: {
        text: "push constant 2\npush constant 3\nadd",
        lineNumberMappings: [],
        fragmentTextMappings: [
          { fragmentId: "V_EXPR", ranges: [{ startOffset: 0, endOffset: 34 }] },
          {
            fragmentId: "V_PUSH2",
            ranges: [{ startOffset: 0, endOffset: 14 }],
          },
          {
            fragmentId: "V_PUSH3",
            ranges: [{ startOffset: 16, endOffset: 30 }],
          },
          { fragmentId: "V_ADD", ranges: [{ startOffset: 32, endOffset: 34 }] },
        ],
      },
      fragments: [
        { id: "V_EXPR", type: VmFragmentType.VM_INSTRUCTION_BLOCK },
        { id: "V_PUSH2", type: VmFragmentType.MEMORY_ACCESS_INSTRUCTION },
        { id: "V_PUSH3", type: VmFragmentType.MEMORY_ACCESS_INSTRUCTION },
        { id: "V_ADD", type: VmFragmentType.ARITHMETIC_INSTRUCTION },
      ],
    });

    relations.push(
      {
        id: "R_VM_CONTAINS",
        type: RelationType.CONTAINS,
        sources: new Set<FragmentId>(["V_EXPR"]),
        targets: new Set<FragmentId>(["V_PUSH2", "V_PUSH3", "V_ADD"]),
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
    );

    return {
      optimizationSteps: [],
      representations,
      relations,
    };
  }

  /**
   * Isolated atomic n:m transformation:
   *
   * {S1, S2} --OPTIMIZED_TO--> {T1, T2, T3}
   *
   * Illustrates resolving two simultaneous copy operations
   * into three sequential operations using a temporary value.
   *
   * This is an abstract graph test, not a Jack compiler pass.
   * The original sources must be treated as one transformation group.
   */
  static createManyToManyTrace(): CompilationTrace {
    return this.withOptimizationHistory({
      optimizationSteps: [],
      representations: [
        {
          sources: [],
          id: "REP_REWRITE_BEFORE",
          stage: JackStage.AST,
          sequenceNumber: 1,
          content: {
            roots: [
              {
                fragmentId: "S_BLOCK",
                label: "Simultaneous swap",
                children: [
                  { fragmentId: "S1", label: "a <- b", children: [] },
                  { fragmentId: "S2", label: "b <- a", children: [] },
                ],
              },
            ],
          },
          fragments: [
            { id: "S_BLOCK", type: AstFragmentType.STATEMENT_BLOCK_NODE },
            { id: "S1", type: AstFragmentType.LET_STATEMENT_NODE },
            { id: "S2", type: AstFragmentType.LET_STATEMENT_NODE },
          ],
        },
        {
          sources: [],
          id: "REP_REWRITE_AFTER",
          stage: JackStage.OPTIMIZED_AST,
          sequenceNumber: 2,
          content: {
            roots: [
              {
                fragmentId: "T_BLOCK",
                label: "Sequential swap",
                children: [
                  { fragmentId: "T1", label: "temp <- a", children: [] },
                  { fragmentId: "T2", label: "a <- b", children: [] },
                  { fragmentId: "T3", label: "b <- temp", children: [] },
                ],
              },
            ],
          },
          fragments: [
            { id: "T_BLOCK", type: AstFragmentType.STATEMENT_BLOCK_NODE },
            { id: "T1", type: AstFragmentType.LET_STATEMENT_NODE },
            { id: "T2", type: AstFragmentType.LET_STATEMENT_NODE },
            { id: "T3", type: AstFragmentType.LET_STATEMENT_NODE },
          ],
        },
      ],
      relations: [
        {
          id: "R_S_CONTAINS",
          type: RelationType.CONTAINS,
          sources: new Set<FragmentId>(["S_BLOCK"]),
          targets: new Set<FragmentId>(["S1", "S2"]),
        },
        {
          id: "R_T_CONTAINS",
          type: RelationType.CONTAINS,
          sources: new Set<FragmentId>(["T_BLOCK"]),
          targets: new Set<FragmentId>(["T1", "T2", "T3"]),
        },
        {
          id: "R_BLOCK_MAP",
          type: RelationType.MAPS_TO,
          sources: new Set<FragmentId>(["S_BLOCK"]),
          targets: new Set<FragmentId>(["T_BLOCK"]),
        },
        {
          id: "R_ATOMIC_REWRITE",
          type: RelationType.OPTIMIZED_TO,
          sources: new Set<FragmentId>(["S1", "S2"]),
          targets: new Set<FragmentId>(["T1", "T2", "T3"]),
        },
      ],
    });
  }

  /**
   * Algebraic simplification:
   *
   * B_EXPR (5 * 1) --OPTIMIZED_TO--+
   *                                +--> C_VALUE (5)
   * B_LEFT (5)   --MAPS_TO--------+
   *
   * The complete expression is simplified, while the
   * original left operand is preserved.
   */
  static createConvergingTrace(): CompilationTrace {
    const originalAst: Representation = this.createOriginalMultiplicationAstRepresentation(0);

    const optimizedAst: Representation = this.createSimplifiedMultiplicationAstRepresentation(1);

    const relations: Relation[] = this.createSimplificationRelations();

    return this.withOptimizationHistory({
      optimizationSteps: [],
      representations: [originalAst, optimizedAst],
      relations,
    });
  }

  /**
   * Isolated elimination scenario:
   *
   * J_EXPR --MAPS_TO--> A_EXPR --OPTIMIZED_TO--> {}
   *
   * Tests the zero-target relation mechanism.
   */
  static createEliminationTrace(): CompilationTrace {
    const baseTrace: CompilationTrace = this.createBaseTrace();

    const representations: Representation[] = baseTrace.representations.slice();
    const relations: Relation[] = baseTrace.relations.slice();

    representations.push({
      sources: [],
      id: "REP_OPT_AST",
      stage: JackStage.OPTIMIZED_AST,
      sequenceNumber: 2,
      content: {
        roots: [],
      },
      fragments: [],
    });

    relations.push({
      id: "R_ELIM",
      type: RelationType.OPTIMIZED_TO,
      sources: new Set<FragmentId>(["A_EXPR"]),
      targets: new Set<FragmentId>(),
    });

    return this.withOptimizationHistory({
      optimizationSteps: [],
      representations,
      relations,
    });
  }

  /**
   * Forward contextual traversal:
   *
   * B_RIGHT (1)
   *    | inverse CONTAINS
   *    v
   * B_EXPR (5 * 1) --OPTIMIZED_TO--> C_VALUE (5)
   *                                      |
   *                                    MAPS_TO
   *                                      v
   *                                   V_PUSH5
   *
   * Only B_RIGHT is reached directly.
   * B_EXPR, C_VALUE and V_PUSH5 must remain contextual.
   */
  static createContextualTrace(): CompilationTrace {
    const convergingTrace: CompilationTrace = this.createConvergingTrace();

    const representations: Representation[] = convergingTrace.representations.slice();

    const relations: Relation[] = convergingTrace.relations.slice();

    representations.push({
      sources: [],
      id: "REP_SIMPLIFICATION_VM",
      stage: JackStage.VM,
      sequenceNumber: 2,
      content: {
        text: "push constant 5",
        lineNumberMappings: [],
        fragmentTextMappings: [
          {
            fragmentId: "V_PUSH5",
            ranges: [{ startOffset: 0, endOffset: 14 }],
          },
        ],
      },
      fragments: [{ id: "V_PUSH5", type: VmFragmentType.MEMORY_ACCESS_INSTRUCTION }],
    });

    relations.push({
      id: "R_RESULT_VM",
      type: RelationType.MAPS_TO,
      sources: new Set<FragmentId>(["C_VALUE"]),
      targets: new Set<FragmentId>(["V_PUSH5"]),
    });

    return {
      optimizationSteps: convergingTrace.optimizationSteps,
      representations,
      relations,
    };
  }

  /**
   * Backward contextual traversal:
   *
   * V_ADD --MAPS_TO--> H_ADD_BLOCK
   *                        |
   *                      CONTAINS
   *                        v
   *                      H_DEC
   *
   * H_DEC has no direct incoming transformation.
   * Backward traversal must reach V_ADD through H_ADD_BLOCK.
   */
  static createBackwardContextTrace(): CompilationTrace {
    return {
      optimizationSteps: [],
      representations: [
        {
          sources: [],
          id: "REP_VM_ADD",
          stage: JackStage.VM,
          sequenceNumber: 0,
          content: {
            text: "add",
            lineNumberMappings: [],
            fragmentTextMappings: [
              {
                fragmentId: "V_ADD",
                ranges: [{ startOffset: 0, endOffset: 2 }],
              },
            ],
          },
          fragments: [{ id: "V_ADD", type: VmFragmentType.ARITHMETIC_INSTRUCTION }],
        },
        {
          sources: [],
          id: "REP_HACK_ADD",
          stage: JackStage.HACK,
          sequenceNumber: 1,
          content: {
            text: "@SP\nAM=M-1\nD=M\nA=A-1\nM=M+D",
            lineNumberMappings: [],
            fragmentTextMappings: [
              {
                fragmentId: "H_ADD_BLOCK",
                ranges: [{ startOffset: 0, endOffset: 25 }],
              },
              {
                fragmentId: "H_SP",
                ranges: [{ startOffset: 0, endOffset: 2 }],
              },
              {
                fragmentId: "H_DEC",
                ranges: [{ startOffset: 4, endOffset: 9 }],
              },
              {
                fragmentId: "H_LOAD",
                ranges: [{ startOffset: 11, endOffset: 13 }],
              },
              {
                fragmentId: "H_PREV",
                ranges: [{ startOffset: 15, endOffset: 19 }],
              },
              {
                fragmentId: "H_WRITE",
                ranges: [{ startOffset: 21, endOffset: 25 }],
              },
            ],
          },
          fragments: [
            { id: "H_ADD_BLOCK", type: HackFragmentType.HACK_INSTRUCTION_BLOCK },
            { id: "H_SP", type: HackFragmentType.A_INSTRUCTION },
            { id: "H_DEC", type: HackFragmentType.C_INSTRUCTION },
            { id: "H_LOAD", type: HackFragmentType.C_INSTRUCTION },
            { id: "H_PREV", type: HackFragmentType.C_INSTRUCTION },
            { id: "H_WRITE", type: HackFragmentType.C_INSTRUCTION },
          ],
        },
      ],
      relations: [
        {
          id: "R_HACK_CONTAINS",
          type: RelationType.CONTAINS,
          sources: new Set<FragmentId>(["H_ADD_BLOCK"]),
          targets: new Set<FragmentId>(["H_SP", "H_DEC", "H_LOAD", "H_PREV", "H_WRITE"]),
        },
        {
          id: "R_VM_ADD_H_BLOCK",
          type: RelationType.MAPS_TO,
          sources: new Set<FragmentId>(["V_ADD"]),
          targets: new Set<FragmentId>(["H_ADD_BLOCK"]),
        },
      ],
    };
  }

  /**
   * Mixed reachability through algebraic simplification:
   *
   * J_EXPR --MAPS_TO--> B_EXPR (5 * 1) --OPTIMIZED_TO--+
   *                       |                           |
   *                     CONTAINS                      v
   *                       |                        C_VALUE
   *                       v                           ^
   *                    B_LEFT (5) ------MAPS_TO-------+
   *
   * Backward traversal from C_VALUE reaches B_EXPR in two ways:
   * directly through R_SIMPLIFY and contextually via B_LEFT.
   *
   * A direct path must take precedence over a contextual path.
   */
  static createMixedReachabilityTrace(): CompilationTrace {
    const jackRepresentation: Representation = {
      sources: [],
      id: "REP_JACK_SIMPLIFICATION",
      stage: JackStage.JACK,
      sequenceNumber: 0,
      content: {
        text: "5*1",
        lineNumberMappings: [],
        fragmentTextMappings: [
          {
            fragmentId: "J_EXPR",
            ranges: [{ startOffset: 0, endOffset: 2 }],
          },
        ],
      },
      fragments: [{ id: "J_EXPR", type: JackFragmentType.BINARY_EXPRESSION }],
    };

    const originalAst: Representation = this.createOriginalMultiplicationAstRepresentation(1);

    const optimizedAst: Representation = this.createSimplifiedMultiplicationAstRepresentation(2);

    const relations: Relation[] = this.createSimplificationRelations();

    relations.push({
      id: "R_J_EXPR_B_EXPR",
      type: RelationType.MAPS_TO,
      sources: new Set<FragmentId>(["J_EXPR"]),
      targets: new Set<FragmentId>(["B_EXPR"]),
    });

    return this.withOptimizationHistory({
      optimizationSteps: [],
      representations: [jackRepresentation, originalAst, optimizedAst],
      relations,
    });
  }

  /**
   * Uses the same graph as createMixedReachabilityTrace(),
   * but processes R_PRESERVE before R_SIMPLIFY.
   *
   * This forces backward traversal to reach B_EXPR
   * contextually before reaching it directly.
   */
  static createContextFirstTrace(): CompilationTrace {
    const trace: CompilationTrace = this.createMixedReachabilityTrace();
    const reorderedRelations: Relation[] = [];

    for (const relation of trace.relations) {
      if (relation.id === "R_PRESERVE") {
        reorderedRelations.unshift(relation);
      } else {
        reorderedRelations.push(relation);
      }
    }

    return {
      optimizationSteps: trace.optimizationSteps,
      representations: trace.representations,
      relations: reorderedRelations,
    };
  }

  /** Adds source states for the single transformation used by graph fixtures. */
  private static withOptimizationHistory(trace: CompilationTrace): CompilationTrace {
    const relation = trace.relations.find(
      (candidate) => candidate.type === RelationType.OPTIMIZED_TO,
    )!;
    const source = trace.representations.find((representation) =>
      representation.fragments.some((fragment) => relation.sources.has(fragment.id)),
    )!;
    const target = trace.representations.find(
      (representation) =>
        representation.stage === JackStage.OPTIMIZED_AST &&
        representation.sequenceNumber === source.sequenceNumber + 1,
    )!;
    const sourceFile = "Graph.jack";
    const beforeJack = "GRAPH_JACK";
    const afterJack = "GRAPH_OPTIMIZED_JACK";
    const representations = trace.representations.map((representation) =>
      representation === source || representation === target
        ? { ...representation, sources: [sourceFile] }
        : representation,
    );
    representations.push(
      {
        sources: [sourceFile],
        id: beforeJack,
        stage: JackStage.JACK,
        sequenceNumber: 0,
        content: { text: "", lineNumberMappings: [], fragmentTextMappings: [] },
        fragments: [],
      },
      {
        sources: [sourceFile],
        id: afterJack,
        stage: JackStage.OPTIMIZED_JACK,
        sequenceNumber: target.sequenceNumber,
        content: { text: "", lineNumberMappings: [], fragmentTextMappings: [] },
        fragments: [],
      },
    );
    return {
      ...trace,
      representations,
      optimizationSteps: [
        {
          rule: OptimizationRule.UNREACHABLE_CODE_ELIMINATION,
          explanation: "Transform graph fragments.",
          sourceFile,
          beforeRepresentationIds: [beforeJack, source.id],
          afterRepresentationIds: [afterJack, target.id],
          relationId: relation.id,
        },
      ],
    };
  }

  /**
   * Creates the original AST for the expression "5 * 1".
   */
  private static createOriginalMultiplicationAstRepresentation(
    sequenceNumber: number,
  ): Representation {
    return {
      sources: [],
      id: "REP_SIMPLIFICATION_BEFORE",
      stage: JackStage.AST,
      sequenceNumber,
      content: {
        roots: [
          {
            fragmentId: "B_EXPR",
            label: "BinaryExpression (*)",
            children: [
              { fragmentId: "B_LEFT", label: "5", children: [] },
              { fragmentId: "B_OP", label: "*", children: [] },
              { fragmentId: "B_RIGHT", label: "1", children: [] },
            ],
          },
        ],
      },
      fragments: [
        { id: "B_EXPR", type: AstFragmentType.BINARY_EXPRESSION_NODE },
        { id: "B_LEFT", type: AstFragmentType.INTEGER_CONSTANT_NODE },
        { id: "B_OP", type: AstFragmentType.OPERATOR_NODE },
        { id: "B_RIGHT", type: AstFragmentType.INTEGER_CONSTANT_NODE },
      ],
    };
  }

  /**
   * Creates the resulting AST after simplifying "5 * 1" to "5".
   */
  private static createSimplifiedMultiplicationAstRepresentation(
    sequenceNumber: number,
  ): Representation {
    return {
      sources: [],
      id: "REP_SIMPLIFICATION_AFTER",
      stage: JackStage.OPTIMIZED_AST,
      sequenceNumber,
      content: {
        roots: [{ fragmentId: "C_VALUE", label: "5", children: [] }],
      },
      fragments: [{ id: "C_VALUE", type: AstFragmentType.INTEGER_CONSTANT_NODE }],
    };
  }

  /**
   * Creates the structural and transformation relations for "5 * 1 -> 5".
   */
  private static createSimplificationRelations(): Relation[] {
    return [
      {
        id: "R_B_CONTAINS",
        type: RelationType.CONTAINS,
        sources: new Set<FragmentId>(["B_EXPR"]),
        targets: new Set<FragmentId>(["B_LEFT", "B_OP", "B_RIGHT"]),
      },
      {
        id: "R_SIMPLIFY",
        type: RelationType.OPTIMIZED_TO,
        sources: new Set<FragmentId>(["B_EXPR"]),
        targets: new Set<FragmentId>(["C_VALUE"]),
      },
      {
        id: "R_PRESERVE",
        type: RelationType.MAPS_TO,
        sources: new Set<FragmentId>(["B_LEFT"]),
        targets: new Set<FragmentId>(["C_VALUE"]),
      },
    ];
  }
}
