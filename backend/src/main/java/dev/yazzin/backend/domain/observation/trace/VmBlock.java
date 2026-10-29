package dev.yazzin.backend.domain.observation.trace;

import dev.yazzin.backend.domain.model.compiler.ast.nodes.AstNode;
import dev.yazzin.backend.domain.model.trace.fragment.Fragment;
import dev.yazzin.backend.domain.observation.compiler.VmInstructionRange;

/** A VM block fragment with its source AST node and instruction range for collecting mappings and containment. */
public record VmBlock(Fragment fragment, AstNode sourceAstNode, VmInstructionRange instructions) {}
