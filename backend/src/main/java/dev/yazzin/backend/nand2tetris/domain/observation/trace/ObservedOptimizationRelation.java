package dev.yazzin.backend.nand2tetris.domain.observation.trace;

import dev.yazzin.backend.nand2tetris.domain.model.jack.optimization.AstOptimizationStep;
import dev.yazzin.backend.shared.domain.model.trace.relation.RelationId;

/** Links an optimizer step to the transformation relation created for its AST rewrite. */
public record ObservedOptimizationRelation(AstOptimizationStep optimizationStep, RelationId changeRelationId) {}
