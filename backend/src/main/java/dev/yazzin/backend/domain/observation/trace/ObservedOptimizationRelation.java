package dev.yazzin.backend.domain.observation.trace;

import dev.yazzin.backend.domain.model.nand2tetris.jack.optimization.AstOptimizationStep;
import dev.yazzin.backend.domain.model.shared.trace.relation.RelationId;

/** Links an optimizer step to the transformation relation created for its AST rewrite. */
public record ObservedOptimizationRelation(AstOptimizationStep optimizationStep, RelationId relationId) {}
